"use client";

import { useEffect, useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { isAddress, getAddress, parseEventLogs, type Address } from "viem";
import { abis, addresses } from "@/lib/contracts";
import { TxLink } from "./TxLink";
import { IconCheck, IconClose } from "./icons";
import { useTranslation } from "@/lib/i18n";
import { inviteUrl, linkAddress, newLinkKey, rememberLink, NAME_MAX } from "@/lib/invite";
import { useToken } from "@/lib/token";
import { useTx } from "@/lib/useTx";
import { useFactoryDojang, useVerifiedMap, legacyCreateAbi, DOJANG_VERIFY_URL } from "@/lib/dojang";

// Show currency amounts with thousands separators while keeping raw digits in state.
const rawNum = (s: string) => s.replace(/[^\d.]/g, "");
const fmtNum = (s: string) => {
  if (!s) return "";
  const [int, dec] = s.split(".");
  const n = int.replace(/^0+(?=\d)/, "");
  return (n === "" ? "0" : Number(n).toLocaleString("en-US")) + (dec !== undefined ? "." + dec : "");
};

export function CreateCircle({ onCreated }: { onCreated: () => void }) {
  const { address } = useAccount();
  const [circleName, setCircleName] = useState("");
  const [members, setMembers] = useState<string[]>(["", ""]);
  const [amount, setAmount] = useState("100000");
  const [bond, setBond] = useState("50000");
  const [minutes, setMinutes] = useState("5");
  const [error, setError] = useState<string | null>(null);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const { t } = useTranslation();
  // Until this resolves we don't know which createCircle signature the factory has.
  const { config: dojang, isLoading: factoryLoading } = useFactoryDojang();
  const { parse, decimals } = useToken(addresses.mkrw);
  // Factories before 1.2 have no invites: fall back to typing addresses.
  const { isSuccess: hasInvites } = useReadContract({ address: addresses.factory, abi: abis.factory as any, functionName: "MAX_NOTE" });
  const [mode, setMode] = useState<"link" | "list">("link");
  const byLink = hasInvites && mode === "link";
  const [seats, setSeats] = useState("3");
  const invite = useTx();
  const verified = useVerifiedMap(members, verifiedOnly ? dojang : null);

  const { writeContract, data: hash, isPending, error: writeError } = useWriteContract();
  const { isLoading: mining, isSuccess, data: receipt } = useWaitForTransactionReceipt({ hash });

  useEffect(() => {
    if (writeError) {
      const e = writeError as any;
      setError(e?.shortMessage ?? e?.message ?? "Transaction failed.");
    }
  }, [writeError]);

  useEffect(() => {
    // let the parent refresh the list once the tx confirms
    if (isSuccess) {
      onCreated();
      if (receipt && circleName.trim()) {
        try {
          const logs = parseEventLogs({
            abi: abis.factory,
            eventName: "CircleCreated",
            logs: receipt.logs,
          }) as any[];
          if (logs && logs.length > 0) {
            const createdAddress = logs[0].args.circle;
            if (createdAddress) {
              localStorage.setItem(`jjan_circle_name_${createdAddress.toLowerCase()}`, circleName.trim());
              window.dispatchEvent(new Event("jjan_name_update"));
            }
          }
        } catch (e) {
          console.error("Failed to parse logs for circle name:", e);
        }
      }
      setMembers(["", ""]);
      setCircleName("");
    }
  }, [isSuccess, receipt, onCreated, circleName]);

  function addMyWallet() {
    if (!address) return;
    setMembers((prev) => {
      if (prev.some((m) => m.trim().toLowerCase() === address.toLowerCase())) return prev;
      const firstEmptyIdx = prev.findIndex((m) => !m.trim());
      if (firstEmptyIdx !== -1) {
        const next = [...prev];
        next[firstEmptyIdx] = address;
        return next;
      }
      return [...prev, address];
    });
  }

  const alreadyIn =
    !!address && members.some((m) => m.trim().toLowerCase() === address.toLowerCase());

  async function makeInvite() {
    setError(null);
    if (Number(seats) < 2) return setError(t.create.errSeats);
    const key = newLinkKey();
    const receipt = await invite.run(async () => ({
      address: addresses.factory,
      abi: abis.factory as any,
      functionName: "openInvite",
      args: [addresses.mkrw, parse(amount), BigInt(Math.round(Number(minutes) * 60)), parse(bond), BigInt(seats), verifiedOnly, linkAddress(key)],
    }));
    if (!receipt) return;
    const [log] = parseEventLogs({ abi: abis.factory as any, eventName: "InviteOpened", logs: receipt.logs }) as any[];
    const link = { factory: addresses.factory, id: log.args.id as bigint, key, name: circleName.trim() };
    rememberLink(link);
    window.location.href = inviteUrl(link);
  }

  function submit() {
    setError(null);
    if (byLink) return void makeInvite();
    const order = members
      .map((s) => s.trim())
      .filter(Boolean);
    if (order.length < 2) return setError(t.create.errMinMembers);
    // Accept any-case addresses (don't require a checksum), then normalize.
    const invalid = order.find((a) => !isAddress(a, { strict: false }));
    if (invalid) return setError(t.create.errInvalidAddr.replace("{addr}", invalid));
    const normalized = order.map((a) => getAddress(a)) as Address[];
    const lower = normalized.map((a) => a.toLowerCase());
    if (new Set(lower).size !== lower.length)
      return setError(t.create.errDuplicateAddr);
    if (verifiedOnly) {
      const unverified = normalized.find((a) => verified[a.toLowerCase()] !== true);
      if (unverified) return setError(t.create.errNotVerified.replace("{addr}", unverified));
    }

    const base = [
      addresses.mkrw,
      parse(amount),
      BigInt(Math.round(Number(minutes) * 60)),
      parse(bond),
      normalized,
    ] as const;
    try {
      writeContract(
        dojang
          ? { address: addresses.factory, abi: abis.factory as any, functionName: "createCircle", args: [...base, verifiedOnly] }
          : { address: addresses.factory, abi: legacyCreateAbi, functionName: "createCircle", args: base }
      );
    } catch (e: any) {
      setError(e?.shortMessage ?? e?.message ?? "Failed to submit.");
    }
  }

  return (
    <div className="card">
      <h2>{t.create.title}</h2>
      <p className="sub">{t.create.desc}</p>

      <div style={{ marginBottom: "16px" }}>
        <label>{t.create.circleNameLabel}</label>
        <input
          type="text"
          maxLength={NAME_MAX}
          placeholder={t.create.circleNamePlaceholder}
          value={circleName}
          onChange={(e) => setCircleName(e.target.value)}
        />
      </div>

      {hasInvites && (
        <div className="seg" role="group">
          <button type="button" aria-pressed={byLink} onClick={() => setMode("link")}>{t.create.modeLink}</button>
          <button type="button" aria-pressed={!byLink} onClick={() => setMode("list")}>{t.create.modeList}</button>
        </div>
      )}

      {byLink ? (
        <div style={{ marginBottom: 16 }}>
          <p className="sub">{t.create.modeLinkDesc}</p>
          <label htmlFor="seats">{t.create.seatsLabel}</label>
          <input id="seats" inputMode="numeric" value={seats} onChange={(e) => setSeats(e.target.value.replace(/\D/g, ""))} />
        </div>
      ) : (<>
      <div className="label-row">
        <label>{t.create.memberWalletsLabel}</label>
        {address && (
          <button type="button" className="chip-btn" onClick={addMyWallet} disabled={alreadyIn}>
            {alreadyIn ? (<><IconCheck size={12} /> {t.create.addedMyWallet}</>) : t.create.addMyWallet}
          </button>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "10px", marginTop: "8px", marginBottom: "16px" }}>
        {members.map((val, idx) => (
          <div key={idx} style={{ display: "flex", gap: "10px", alignItems: "center" }}>
            <span className="mono" style={{ fontSize: "13px", color: "var(--muted)", width: "24px", textAlign: "right" }}>
              #{idx + 1}
            </span>
            <input
              type="text"
              placeholder={t.create.memberInputPlaceholder.replace("{num}", String(idx + 1))}
              value={val}
              onChange={(e) => {
                const next = [...members];
                next[idx] = e.target.value;
                setMembers(next);
              }}
              style={{ fontFamily: 'ui-monospace, "SF Mono", Menlo, monospace' }}
            />
            {verifiedOnly && isAddress(val.trim(), { strict: false }) && (
              <span
                className={`tagchip ${verified[val.trim().toLowerCase()] ? "turn" : ""}`}
                style={{ flexShrink: 0 }}
              >
                {verified[val.trim().toLowerCase()] === undefined
                  ? "…"
                  : verified[val.trim().toLowerCase()]
                  ? (<><IconCheck size={10} /> {t.create.verified}</>)
                  : t.create.notVerified}
              </span>
            )}
            {members.length > 2 && (
              <button
                type="button"
                className="ghost"
                onClick={() => {
                  const next = members.filter((_, i) => i !== idx);
                  setMembers(next);
                }}
                style={{ padding: "10px", width: "42px", height: "42px", flexShrink: 0, display: "inline-flex", justifyContent: "center", alignItems: "center" }}
                title="Remove member"
              >
                <IconClose size={16} />
              </button>
            )}
          </div>
        ))}
        <button
          type="button"
          className="ghost"
          onClick={() => setMembers([...members, ""])}
          style={{ width: "fit-content", padding: "8px 16px", fontSize: "13px", marginTop: "4px" }}
        >
          {t.create.addMember}
        </button>
      </div>

      </>)}

      {dojang && (
        <div className="verify-opt">
          <label className="verify-toggle">
            <input
              type="checkbox"
              checked={verifiedOnly}
              onChange={(e) => setVerifiedOnly(e.target.checked)}
            />
            <span>{t.create.verifiedOnlyLabel}</span>
          </label>
          <p className="sub" style={{ margin: "4px 0 0 26px" }}>
            {t.create.verifiedOnlyDesc}{" "}
            <a href={DOJANG_VERIFY_URL} target="_blank" rel="noreferrer">{t.create.getVerified}</a>
          </p>
        </div>
      )}

      <div className="row">
        <div className="grow">
          <label>{t.create.contributionLabel}</label>
          <input inputMode="numeric" value={fmtNum(amount)} onChange={(e) => setAmount(rawNum(e.target.value))} />
        </div>
        <div className="grow">
          <label>{t.create.bondLabel}</label>
          <input inputMode="numeric" value={fmtNum(bond)} onChange={(e) => setBond(rawNum(e.target.value))} />
        </div>
        <div className="grow">
          <label>{t.create.roundLengthLabel}</label>
          <input inputMode="numeric" value={minutes} onChange={(e) => setMinutes(rawNum(e.target.value))} />
        </div>
      </div>

      <div className="row" style={{ marginTop: 16 }}>
        <button onClick={submit} disabled={isPending || mining || invite.busy || factoryLoading || decimals === undefined}>
          {isPending || invite.busy ? t.create.confirmWallet : mining ? t.create.creating : byLink ? t.create.openInviteBtn : t.create.createBtn}
        </button>
        {isSuccess && <span className="pill ok"><IconCheck size={12} /> {t.create.created}</span>}
        <TxLink hash={hash} />
      </div>
      {(error ?? invite.error) && <p className="notice" role="alert" style={{ color: "var(--accent)" }}>{error ?? invite.error}</p>}
    </div>
  );
}
