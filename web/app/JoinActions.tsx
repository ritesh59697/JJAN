"use client";

import { useAccount, usePublicClient, useReadContracts, useSignTypedData } from "wagmi";
import { parseSignature, type Address } from "viem";
import { abis } from "@/lib/contracts";
import { permitTypes, useToken } from "@/lib/token";
import { useTx } from "@/lib/useTx";
import { useTranslation } from "@/lib/i18n";
import { TxLink } from "./TxLink";

/** Everything between "I want in" and "my bond is posted": test money if the wallet is
 *  short, then one signature and one transaction where the token allows it, or approve
 *  and join on older circles. */
export function JoinActions({
  circle, token, bond, contribution, rounds, hasPermitJoin, onJoined,
}: {
  circle: Address; token: Address; bond: bigint; contribution: bigint; rounds: number; hasPermitJoin: boolean; onJoined: () => void;
}) {
  const { address } = useAccount();
  const client = usePublicClient();
  const { t } = useTranslation();
  const { signTypedDataAsync } = useSignTypedData();
  const { permitDomain, fmt, symbol, isLoading } = useToken(token);
  const base = { address: token, abi: abis.mkrw as any } as const;
  const { data, refetch } = useReadContracts({
    contracts: [
      { ...base, functionName: "balanceOf", args: [address] },
      { ...base, functionName: "allowance", args: [address, circle] },
    ],
    query: { enabled: !!address },
  });
  const { run, busy, hash, error } = useTx(() => refetch());

  const balance = data?.[0]?.result as bigint | undefined;
  const allowance = data?.[1]?.result as bigint | undefined;
  if (!address || balance === undefined || allowance === undefined || isLoading) return <span className="pill">…</span>;

  // Covers the bond and every round, so nothing needs approving again.
  const whole = bond + contribution * BigInt(rounds);
  const oneStep = hasPermitJoin && !!permitDomain;

  const getMoney = () => run(async () => ({ ...base, functionName: "faucet", args: [whole - balance] }));
  const approve = () => run(async () => ({ ...base, functionName: "approve", args: [circle, whole] }));
  const join = async () => {
    const ok = await run(async () => {
      const call = { address: circle, abi: abis.circle as any };
      // Compare with the whole amount: a member who left and came back has already used
      // part of an earlier allowance on the first bond.
      if (allowance >= whole || !oneStep) return { ...call, functionName: "join", args: [] };
      const [nonce, block, duration] = await Promise.all([
        client!.readContract({ ...base, functionName: "nonces", args: [address] }) as Promise<bigint>,
        client!.getBlock(),
        client!.readContract({ ...call, functionName: "roundDuration" }) as Promise<bigint>,
      ]);
      // One round is plenty of time to confirm, and it follows the circle's own pace.
      const deadline = block.timestamp + duration;
      const signature = await signTypedDataAsync({
        domain: permitDomain!,
        types: permitTypes,
        primaryType: "Permit",
        message: { owner: address, spender: circle, value: whole, nonce, deadline },
      });
      const { r, s, v, yParity } = parseSignature(signature);
      return { ...call, functionName: "joinWithPermit", args: [whole, deadline, Number(v ?? BigInt(yParity + 27)), r, s] };
    });
    if (ok) onJoined();
  };

  const fill = (s: string) =>
    s.replace("{total}", fmt(whole)).replace("{bond}", fmt(bond)).replace("{amount}", fmt(contribution)).replace("{rounds}", String(rounds)).replaceAll("{symbol}", symbol);

  return (
    <div style={{ width: "100%" }}>
      <p className="notice" style={{ marginTop: 0 }}>{fill(t.join.costNotice)}</p>
      <div className="row">
        {balance < whole ? (
          <button onClick={getMoney} disabled={busy}>{t.join.getMoney}</button>
        ) : allowance < whole && !oneStep ? (
          <button onClick={approve} disabled={busy}>{fill(t.join.approve)}</button>
        ) : (
          <button onClick={join} disabled={busy}>{fill(t.join.join)}</button>
        )}
        {busy && <span className="pill">{t.detail.working}</span>}
        <TxLink hash={hash} />
      </div>
      {error && <p className="notice" role="alert" style={{ color: "var(--accent)" }}>{error}</p>}
    </div>
  );
}
