"use client";

import { useState, useEffect } from "react";
import { useAccount, useBlock, useReadContract, useReadContracts } from "wagmi";
import { useTx } from "@/lib/useTx";
import { type Address } from "viem";
import { abis } from "@/lib/contracts";
import { useToken } from "@/lib/token";
import { JoinActions } from "./JoinActions";
import { TxLink } from "./TxLink";
import { IconCheck } from "./icons";
import { useTranslation } from "@/lib/i18n";

function short(a: string) {
  return `${a.slice(0, 6)}…${a.slice(-4)}`;
}

function RoundNode({
  member,
  index,
  circle,
  isCurrent,
  isDone,
  isUser,
  started,
  name,
}: {
  name?: string;
  member: Address;
  index: number;
  circle: Address;
  isCurrent: boolean;
  isDone: boolean;
  isUser: boolean;
  started: boolean;
}) {
  const { data: joined } = useReadContract({
    address: circle,
    abi: abis.circle as any,
    functionName: "isMember",
    args: [member],
  });
  const { t } = useTranslation();

  return (
    <div className={`round-node ${isCurrent ? "current" : ""} ${isDone ? "done" : ""}`}>
      <div className="r" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span>{t.detail.roundRecipient.replace("{num}", String(index + 1))}</span>
        {!started && (
          joined ? (
            <span style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              fontSize: "11px",
              color: "var(--ok)",
              backgroundColor: "var(--go-bg)",
              border: "1px solid var(--go-border)",
              padding: "2px 8px",
              borderRadius: "999px",
              fontWeight: 600
            }}>
              <IconCheck size={10} /> {t.detail.statusJoined}
            </span>
          ) : (
            <span style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "4px",
              fontSize: "11px",
              color: "var(--accent)",
              backgroundColor: "rgba(229, 72, 77, 0.06)",
              border: "1px solid rgba(229, 72, 77, 0.22)",
              padding: "2px 8px",
              borderRadius: "999px",
              fontWeight: 600
            }}>
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ display: "block", flex: "none" }}>
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              {t.detail.statusNotJoined}
            </span>
          )
        )}
      </div>
      <div className="who mono">
        {name ? `${name} · ` : ""}{short(member)}
        {isUser ? ` (${t.invite.you})` : ""}
      </div>
    </div>
  );
}

export function CircleDetail({
  circle, name, names, outsiderNote,
}: {
  circle: Address;
  name?: string; // circle name carried by an invite link
  names?: Record<string, string>; // wallet (lower case) => nickname, from an invite link
  outsiderNote?: string; // shown to a connected wallet that has no seat
}) {
  const { address } = useAccount();
  const base = { address: circle, abi: abis.circle as any } as const;
  const { t } = useTranslation();

  const [warning, setWarning] = useState<string | null>(null);
  const [now, setNow] = useState<number>(Math.floor(Date.now() / 1000));

  const [localName, setLocalName] = useState<string>("");
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput] = useState("");

  useEffect(() => {
    const loadName = () => {
      const stored = localStorage.getItem(`jjan_circle_name_${circle.toLowerCase()}`);
      setLocalName(stored || name || "");
      setNameInput(stored || name || "");
    };
    loadName();
    window.addEventListener("jjan_name_update", loadName);
    return () => window.removeEventListener("jjan_name_update", loadName);
  }, [circle, name]);

  const saveName = () => {
    const trimmed = nameInput.trim();
    if (trimmed) {
      localStorage.setItem(`jjan_circle_name_${circle.toLowerCase()}`, trimmed);
      setLocalName(trimmed);
    } else {
      localStorage.removeItem(`jjan_circle_name_${circle.toLowerCase()}`);
      setLocalName("");
    }
    setIsEditingName(false);
    window.dispatchEvent(new Event("jjan_name_update"));
  };

  const { data, refetch } = useReadContracts({
    contracts: [
      { ...base, functionName: "members" },
      { ...base, functionName: "contribution" },
      { ...base, functionName: "bond" },
      { ...base, functionName: "started" },
      { ...base, functionName: "finished" },
      { ...base, functionName: "currentRound" },
      { ...base, functionName: "totalBonds" },
      { ...base, functionName: "roundStart" },
      { ...base, functionName: "roundDuration" },
      // absent on v1 circles: the read fails and the chip just doesn't show
      { ...base, functionName: "verifiedOnly" },
      // absent before 1.2: no leave(), so a bond posted there waits for the circle to end
      { ...base, functionName: "version" },
      { ...base, functionName: "token" },
    ],
    // friends act from their own phones, so keep the page current without a reload
    query: { refetchInterval: 3000 },
  });
  const token = data?.[11]?.result as Address | undefined;
  const { fmt, symbol } = useToken(token);
  const isInvited = !!address && ((data?.[0]?.result as Address[] | undefined) ?? []).some((m) => m.toLowerCase() === address.toLowerCase());

  const members = (data?.[0]?.result as Address[]) ?? [];
  const contribution = data?.[1]?.result as bigint | undefined | null;
  const bond = data?.[2]?.result as bigint | undefined | null;
  const started = data?.[3]?.result as boolean | undefined | null;
  const finished = data?.[4]?.result as boolean | undefined | null;
  const currentRound = Number((data?.[5]?.result as bigint | undefined | null) ?? 0n);
  const roundStart = data?.[7]?.result as bigint | undefined | null;
  const roundDuration = data?.[8]?.result as bigint | undefined | null;
  const verifiedOnly = data?.[9]?.result === true;
  const canLeave = data?.[10]?.status === "success";
  const isOldCircle = data?.[10]?.status === "failure";

  // Count seats from isMember, not from the bond total: that breaks when the bond is 0.
  const { data: joinedData, refetch: refetchJoined } = useReadContracts({
    contracts: members.map((m) => ({ ...base, functionName: "isMember", args: [m] })),
    query: { enabled: members.length > 0 && started === false, refetchInterval: 3000 },
  });
  const joinedCount = joinedData?.filter((r) => r.result === true).length ?? 0;
  const allJoined = members.length > 0 && joinedCount >= members.length;

  // Count down on the chain's clock, not the phone's: a phone set a minute wrong would
  // offer "close round" too early or too late.
  const { data: block } = useBlock({ query: { enabled: started === true && !finished, refetchInterval: 5000 } });
  useEffect(() => {
    if (!block) return;
    const skew = Number(block.timestamp) - Date.now() / 1000;
    const tick = () => setNow(Math.floor(Date.now() / 1000 + skew));
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [block]);

  const endTime = roundStart !== undefined && roundStart !== null && roundDuration !== undefined && roundDuration !== null
    ? Number((roundStart as bigint) + (roundDuration as bigint))
    : 0;
  const timeLeft = endTime > now ? endTime - now : 0;
  const canClose = !!block && timeLeft === 0;

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  const { data: isMemberOfCircle, refetch: refetchIsMember } = useReadContract({
    ...base,
    functionName: "isMember",
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });

  const { data: allowance, refetch: refetchAllowance } = useReadContract({
    address: token,
    abi: abis.mkrw as any,
    functionName: "allowance",
    args: address ? [address, circle] : undefined,
    query: { enabled: !!address && !!token },
  });

  const { data: paidThisRound, refetch: refetchPaid } = useReadContract({
    ...base,
    functionName: "paid",
    args: address ? [BigInt(currentRound), address] : undefined,
    query: { enabled: !!address && started === true },
  });

  const { data: myBond, refetch: refetchMyBond } = useReadContract({
    ...base,
    functionName: "bondOf",
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });

  const refreshAll = () => {
    refetch();
    refetchIsMember();
    refetchJoined();
    refetchAllowance();
    refetchPaid();
    refetchMyBond();
  };
  const { run, busy, hash, error } = useTx(refreshAll);

  useEffect(() => {
    setWarning(null);
  }, [address, circle]);

  const needsAllowance =
    contribution !== undefined && contribution !== null && allowance !== undefined && (allowance as bigint) < contribution;

  const tx = (functionName: string, args: any[] = []) => run(async () => ({ ...base, functionName, args }));
  // Only for the rounds still to come; the bond is already posted.
  const allowRounds = () =>
    run(async () => ({
      address: token,
      abi: abis.mkrw as any,
      functionName: "approve",
      args: [circle, contribution! * BigInt(members.length - currentRound)],
    }));
  const money = (text: string, v?: bigint | null) => text.replace("{amount}", fmt(v)).replace("{symbol}", symbol);

  const status = finished
    ? t.detail.finished
    : started
    ? t.detail.roundOf.replace("{current}", String(currentRound + 1)).replace("{total}", String(members.length))
    : t.detail.waitingMembers;

  return (
    <div className="card">
      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
        <div style={{ flex: 1 }}>
          {isEditingName ? (
            <div style={{ display: "flex", gap: "8px", alignItems: "center", marginTop: "4px", marginBottom: "8px" }}>
              <input
                type="text"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder={t.detail.renamePlaceholder}
                style={{ fontSize: "16px", padding: "6px 12px", width: "auto", maxWidth: "240px" }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") saveName();
                  if (e.key === "Escape") {
                    setNameInput(localName);
                    setIsEditingName(false);
                  }
                }}
                autoFocus
              />
              <button onClick={saveName} className="chip-btn" style={{ padding: "6px 12px" }}>{t.detail.saveBtn}</button>
              <button onClick={() => { setNameInput(localName); setIsEditingName(false); }} className="chip-btn ghost" style={{ padding: "6px 12px" }}>{t.detail.cancelBtn}</button>
            </div>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <h2 style={{ margin: 0 }}>{localName || `Circle ${short(circle)}`}</h2>
              {verifiedOnly && <span className="tagchip verified"><IconCheck size={10} /> {t.row.verifiedChip}</span>}
              <button
                onClick={() => setIsEditingName(true)}
                className="chip-btn"
                style={{ padding: "2px 8px", fontSize: "11px", height: "auto" }}
              >
                {t.detail.renameBtn}
              </button>
            </div>
          )}
          {localName && <p className="sub mono" style={{ margin: "4px 0 0" }}>{circle}</p>}
        </div>
        <span className={`pill ${started && !finished ? "ok" : ""}`} style={{ flexShrink: 0 }}>{status}</span>
      </div>
      {!localName && <p className="sub mono" style={{ margin: "4px 0 12px" }}>{circle}</p>}

      <div className="stat">
        <div><div className="n">{fmt(contribution)}</div><div className="l">{t.detail.mkrwRound}</div></div>
        <div><div className="n">{members.length}</div><div className="l">{t.detail.members}</div></div>
        <div><div className="n">{fmt(bond)}</div><div className="l">{t.detail.bond}</div></div>
        <div><div className="n">{fmt(contribution !== undefined && contribution !== null ? contribution * BigInt(members.length) : undefined)}</div><div className="l">{t.detail.potRound}</div></div>
      </div>

      <div className="round-track">
        {members.map((m, i) => (
          <RoundNode
            key={m}
            member={m}
            index={i}
            circle={circle}
            isCurrent={i === currentRound && !!started && !finished}
            isDone={i < currentRound}
            name={names?.[m.toLowerCase()]}
            isUser={address !== undefined && m.toLowerCase() === address.toLowerCase()}
            started={!!started}
          />
        ))}
      </div>

      {warning && (
        <p className="notice" style={{ color: "#ef4444", borderColor: "#ef4444", backgroundColor: "rgba(239, 68, 68, 0.05)" }}>
          {warning}
        </p>
      )}

      {started === false && isMemberOfCircle === false && isInvited && token && bond !== undefined && bond !== null && contribution && (
        <JoinActions
          circle={circle}
          token={token}
          bond={bond}
          contribution={contribution}
          rounds={members.length}
          hasPermitJoin={canLeave}
          onJoined={refreshAll}
        />
      )}
      {!!address && members.length > 0 && !isInvited && outsiderNote && <p className="notice">{outsiderNote}</p>}

      <div className="row" style={{ marginTop: 8 }}>
        {!started && isMemberOfCircle === true && canLeave && (
          <button className="ghost" onClick={() => tx("leave")} disabled={busy}>
            {t.detail.leaveBtn}
          </button>
        )}
        {!started && (
          <button
            className="gold"
            onClick={() => {
              if (!allJoined) {
                setWarning(t.detail.warningJoinedAll);
                return;
              }
              setWarning(null);
              tx("start");
            }}
            disabled={busy || !allJoined}
          >
            {allJoined ? t.detail.startCircle : t.detail.startCircleStatus.replace("{joined}", String(joinedCount)).replace("{total}", String(members.length))}
          </button>
        )}
        {started && !finished && (
          <>
            {isMemberOfCircle === true && (
              needsAllowance && !paidThisRound ? (
                <button onClick={allowRounds} disabled={busy}>
                  {money(t.detail.allowRound, contribution! * BigInt(members.length - currentRound))}
                </button>
              ) : (
                <button onClick={() => tx("contribute")} disabled={busy || paidThisRound === true}>
                  {paidThisRound ? (<><IconCheck /> {t.detail.contributedBtn}</>) : money(t.detail.payRound, contribution)}
                </button>
              )
            )}
            <button
              className="gold"
              onClick={() => {
                if (!canClose) {
                  setWarning(t.detail.warningRoundNotOver.replace("{time}", formatTime(timeLeft)));
                  return;
                }
                setWarning(null);
                tx("closeRound");
              }}
              disabled={busy || !canClose}
            >
              {canClose ? t.detail.closeRoundPay : t.detail.closeRoundTimer.replace("{time}", formatTime(timeLeft))}
            </button>
          </>
        )}
        {finished && isInvited && (
          <button
            onClick={() => tx("withdrawBond")}
            disabled={busy || myBond === undefined || myBond === null || myBond === 0n}
          >
            {myBond === 0n ? (<><IconCheck /> {t.detail.bondClaimed}</>) : t.detail.withdrawBond}
          </button>
        )}
        {busy && <span className="pill">{t.detail.working}</span>}
        <TxLink hash={hash} />
      </div>

      {error && <p className="notice" role="alert" style={{ color: "var(--accent)" }}>{error}</p>}
      {started === false && canLeave && <p className="notice">{t.detail.leaveNotice}</p>}
      {started === false && isOldCircle && <p className="notice">{t.detail.oldCircleNotice}</p>}

      <p className="notice">
        {t.detail.nonCustodialNotice}
      </p>
    </div>
  );
}
