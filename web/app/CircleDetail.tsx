"use client";

import { useState, useEffect, useRef } from "react";
import { useAccount } from "wagmi";
import { nameOf, saveCircleName, timeLeft as inWords, useChainNow, useNames } from "@/lib/circles";
import { useReads } from "@/lib/reads";
import { useTx } from "@/lib/useTx";
import { type Address } from "viem";
import { abis, isTeamCircle } from "@/lib/contracts";
import { useToken } from "@/lib/token";
import { JoinActions } from "./JoinActions";
import { Table, type Flow } from "./Table";
import { TxLink } from "./TxLink";
import { IconArrowUpRight, IconCheck } from "./icons";
import { giwaTestnet } from "@/lib/chain";
import { useTranslation } from "@/lib/i18n";

function short(a: string) {
  return `${a.slice(0, 6)}…${a.slice(-4)}`;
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

  const saved = useNames(circle);
  const localName = saved.circle || name || "";
  const people = { ...saved.people, ...names };
  const [asking, setAsking] = useState(false); // closing while someone has not paid needs a second yes
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput] = useState("");

  const saveName = () => {
    saveCircleName(circle, nameInput);
    setIsEditingName(false);
  };

  const { data, refetch } = useReads({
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
  const { data: joinedData, refetch: refetchJoined } = useReads({
    contracts: members.map((m) => ({ ...base, functionName: "isMember", args: [m] })),
    query: { enabled: members.length > 0 && started === false, refetchInterval: 3000 },
  });
  const { data: paidData, refetch: refetchPaid } = useReads({
    contracts: members.map((m) => ({ ...base, functionName: "paid", args: [BigInt(currentRound), m] })),
    query: { enabled: members.length > 0 && started === true && !finished, refetchInterval: 3000 },
  });
  const paidCount = started && !finished ? paidData?.filter((r) => r.result === true).length ?? 0 : 0;
  const joinedCount = joinedData?.filter((r) => r.result === true).length ?? 0;
  const allJoined = members.length > 0 && joinedCount >= members.length;

  const now = useChainNow(started === true && !finished);
  const endTime = roundStart !== undefined && roundStart !== null && roundDuration !== undefined && roundDuration !== null
    ? Number((roundStart as bigint) + (roundDuration as bigint))
    : 0;
  const canClose = now !== undefined && endTime > 0 && now >= endTime;
  const left = now === undefined ? "…" : canClose ? t.home.over : t.home.left.replace("{time}", inWords(endTime - now, t.home));

  // Coins move when the chain says a friend paid or a round was paid out, whoever pressed it.
  const seen = useRef<{ round: number; paid: boolean[] } | null>(null);
  const [flow, setFlow] = useState<Flow>();
  const [live, setLive] = useState(false); // a round was paid out while this page was open
  const paidList = paidData?.map((r) => r.result === true);
  const paidKey = paidList?.join();
  useEffect(() => {
    if (!started) return;
    const before = seen.current;
    if (before && currentRound > before.round) {
      setFlow({ key: `out${currentRound}`, seats: [currentRound - 1], out: true });
      setLive(true);
      setAsking(false);
    } else if (before && paidList && before.round === currentRound) {
      const fresh = paidList.flatMap((p, i) => (p && before.paid.length > 0 && !before.paid[i] ? [i] : []));
      if (fresh.length > 0) setFlow({ key: `in${currentRound}-${paidKey}`, seats: fresh });
    }
    seen.current = { round: currentRound, paid: paidList ?? (before?.round === currentRound ? before.paid : []) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [started, currentRound, paidKey]);

  // Refreshed like the rest: this wallet may have joined or paid from another tab.
  const { data: mine, refetch: refetchMine } = useReads({
    contracts: [
      { ...base, functionName: "isMember", args: [address] },
      { ...base, functionName: "bondOf", args: [address] },
      { address: token, abi: abis.mkrw as any, functionName: "allowance", args: [address, circle] },
    ],
    query: { enabled: !!address && !!token, refetchInterval: 3000 },
  });
  const isMemberOfCircle = mine?.[0]?.result as boolean | undefined;
  const myBond = mine?.[1]?.result as bigint | undefined;
  const paidThisRound = paidData?.[members.findIndex((m) => m.toLowerCase() === address?.toLowerCase())]?.result as boolean | undefined;
  const allowance = mine?.[2]?.result as bigint | undefined;

  const refreshAll = () => {
    refetch();
    if (started) refetchPaid();
    else refetchJoined();
    refetchMine();
  };
  const { run, busy, hash, error } = useTx(refreshAll);

  useEffect(() => setAsking(false), [address]);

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

  const who = (m: Address) => nameOf(m, address, people, t.invite.you);
  const list = (all: Address[]) => all.map(who).join(", ");
  const full = contribution ? contribution * BigInt(members.length) : undefined;
  const late = members.filter((_, i) => paidData?.[i]?.result !== true);
  const missing = members.filter((_, i) => joinedData?.[i]?.result !== true);
  const turn = members[currentRound];
  const lastPot = currentRound > 0 ? members[currentRound - 1] : undefined;
  const isMe = (m?: Address) => !!m && m.toLowerCase() === address?.toLowerCase();
  const myTurn = isMe(turn);
  const inCircle = isMemberOfCircle === true;
  const now_ = t.now;
  const potTo = myTurn ? t.home.yourPot : turn ? t.home.theirPot.replace("{name}", who(turn)) : "";
  const say = (x: string) => money(x, contribution).replace("{pot}", fmt(full)).replace("{bond}", fmt(bond)).replace("{joined}", String(joinedCount)).replace("{total}", String(members.length));

  // One sentence for where things stand, and what it means for this wallet.
  const [title, desc] =
    started === undefined || started === null || (started && !finished && !paidData) ? ["…", ""]
    : finished ? (myBond ? [now_.bond, say(now_.bondDesc)] : [now_.done, inCircle ? now_.doneDesc : ""])
    : !started ? (
      allJoined ? [now_.start, isInvited ? now_.startDesc : ""]
      : isInvited && isMemberOfCircle === false ? [now_.join, now_.joinDesc]
      : [now_.waitJoin.replace("{names}", list(missing)), ""])
    : inCircle && !paidThisRound ? (canClose ? [now_.late, now_.lateDesc] : [say(now_.pay), `${potTo} ${left}`])
    : canClose ? [myTurn ? now_.closeMine : now_.close.replace("{name}", turn ? who(turn) : ""), late.length ? now_.closeLate.replace("{names}", list(late)) : now_.closeDesc]
    : late.length ? [inCircle ? now_.paid : now_.running, `${now_.waitPay.replace("{names}", list(late))} ${left}`]
    : [now_.allPaid, `${potTo} ${left}`];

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
                style={{ fontSize: "16px", padding: "8px 12px", width: "auto", maxWidth: "240px" }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") saveName();
                  if (e.key === "Escape") {
                    setIsEditingName(false);
                  }
                }}
                autoFocus
              />
              <button onClick={saveName} className="chip-btn" style={{ padding: "8px 12px" }}>{t.detail.saveBtn}</button>
              <button onClick={() => setIsEditingName(false)} className="chip-btn ghost" style={{ padding: "8px 12px" }}>{t.detail.cancelBtn}</button>
            </div>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
              <h2 style={{ margin: 0 }}>{localName || t.home.unnamed.replace("{n}", members.length ? String(members.length) : "…")}</h2>
              {isTeamCircle(members) && <span className="tagchip">{t.row.teamDemo}</span>}
              {verifiedOnly && <span className="tagchip verified"><IconCheck size={12} /> {t.row.verifiedChip}</span>}
            </div>
          )}
        </div>
        <span className={`pill ${started && !finished ? "ok" : ""}`} style={{ flexShrink: 0 }}>{status}</span>
      </div>
      <div className="circle-view">
        <Table
          label={t.detail.tableLabel}
          seats={members.map((m, i) => ({
            id: m,
            name: who(m),
            state: started ? (paidData?.[i]?.result === true && !finished ? "paid" : "in") : joinedData?.[i]?.result === true ? "in" : "empty",
            isNext: !finished && i === currentRound,
            isDone: i < currentRound,
          }))}
          flow={flow}
          fill={members.length ? paidCount / members.length : 0}
          amount={started === false ? joinedCount : fmt(contribution ? contribution * BigInt(paidCount) : contribution === undefined ? undefined : 0n)}
          caption={started === false ? t.detail.seatsFilled.replace("{total}", String(members.length)) : t.detail.potNow}
        />
        <div className="circle-do">
          {started && lastPot && (finished || !canClose) && (
            <p className="paid-out" role="status"><IconCheck /> {isMe(lastPot) ? now_.paidOutMine : now_.paidOut.replace("{name}", who(lastPot))} {finished || !live ? "" : myTurn ? now_.nextMine : now_.next.replace("{name}", turn ? who(turn) : "")}</p>
          )}
          <h3 className="now-title">{title}</h3>
          {desc && <p className="now-desc">{desc}</p>}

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

      {asking && (
        <div className="ask-close" role="alert">
          <p>{late.some(isMe) ? myBond === 0n ? now_.sureNoBond : money(now_.sureMine, contribution && myBond !== undefined && myBond < contribution ? myBond : contribution) : now_.sure.replace("{names}", list(late))}</p>
          <div className="row">
            <button className="warn" onClick={() => setAsking(false)} disabled={busy}>{late.some(isMe) ? now_.goBack : now_.wait}</button>
            <button className="ghost" onClick={() => tx("closeRound")} disabled={busy}>{now_.anyway}</button>
          </div>
        </div>
      )}

      <div className="row now-act">
        {started === false && isInvited && allJoined && (
          <button onClick={() => tx("start")} disabled={busy}>{t.detail.startCircle}</button>
        )}
        {!started && inCircle && canLeave && (
          <button className="ghost" onClick={() => tx("leave")} disabled={busy}>{t.detail.leaveBtn}</button>
        )}
        {started && !finished && inCircle && paidThisRound === false && (
          needsAllowance ? (
            <button onClick={allowRounds} disabled={busy}>{money(t.detail.allowRound, contribution! * BigInt(members.length - currentRound))}</button>
          ) : (
            <button onClick={() => tx("contribute")} disabled={busy}>{money(t.detail.payRound, contribution)}</button>
          )
        )}
        {started && !finished && inCircle && paidThisRound && <span className="did"><IconCheck /> {t.detail.contributedBtn}</span>}
        {started && !finished && canClose && !asking && (
          <button className={inCircle && !paidThisRound ? "ghost" : ""} onClick={() => (late.length ? setAsking(true) : tx("closeRound"))} disabled={busy || !paidData}>
            {inCircle && !paidThisRound ? now_.closeUnpaid : t.detail.closeRoundPay}
          </button>
        )}
        {finished && isInvited && (
          myBond === 0n ? <span className="did"><IconCheck /> {t.detail.bondClaimed}</span>
          : <button onClick={() => tx("withdrawBond")} disabled={busy || !myBond}>{t.detail.withdrawBond}</button>
        )}
        {busy && <span className="pill">{t.detail.working}</span>}
        <TxLink hash={hash} />
      </div>

      {error && <p className="notice bad" role="alert">{error}</p>}
      {started === false && canLeave && isInvited && <p className="notice">{t.detail.leaveNotice}</p>}
      {started === false && isOldCircle && isInvited && <p className="notice">{t.detail.oldCircleNotice}</p>}

          <div className="stat three">
            <div><div className="n">{fmt(contribution)}</div><div className="l">{t.detail.mkrwRound}</div></div>
            <div><div className="n">{fmt(full)}</div><div className="l">{t.detail.potRound}</div></div>
            <div><div className="n">{fmt(bond)}</div><div className="l">{t.detail.bond}</div></div>
          </div>
          <p className="notice">{t.detail.nonCustodialNotice}</p>
          <div className="circle-foot">
            <a className="link mono" href={`${giwaTestnet.blockExplorers.default.url}/address/${circle}`} target="_blank" rel="noreferrer">
              {short(circle)} <IconArrowUpRight size={16} />
            </a>
            {!isEditingName && <button className="chip-btn" onClick={() => { setNameInput(localName); setIsEditingName(true); }}>{t.detail.renameBtn}</button>}
          </div>
        </div>
      </div>
    </div>
  );
}
