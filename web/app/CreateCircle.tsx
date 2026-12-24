"use client";

import { useEffect, useRef, useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { isAddress, getAddress, parseEventLogs, type Address } from "viem";
import { abis, addresses } from "@/lib/contracts";
import { giwaTestnet } from "@/lib/chain";
import { saveCircleName } from "@/lib/circles";
import { Table } from "./Table";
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

const MOST = 12; // seats the table can show clearly
const LENGTHS = [["week", 10080], ["month", 43200], ["day", 1440], ["test", 5]] as const; // minutes

export function CreateCircle({ onCreated }: { onCreated: (circle?: Address) => void }) {
  const [step, setStep] = useState(0);
  const { address } = useAccount();
  const [circleName, setCircleName] = useState("");
  const [members, setMembers] = useState<string[]>(["", ""]);
  const [amount, setAmount] = useState("100000");
  const [ownBond, setBond] = useState<string>(); // half a round until someone types their own
  const [minutes, setMinutes] = useState(String(LENGTHS[giwaTestnet.testnet ? 3 : 0][1])); // on a test network a payout should be minutes away
  const [error, setError] = useState<string | null>(null);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const { t } = useTranslation();
  // Until this resolves we don't know which createCircle signature the factory has.
  const { config: dojang, isLoading: factoryLoading } = useFactoryDojang();
  const { parse, decimals } = useToken(addresses.mkrw);
  const bond = ownBond ?? String(Number(amount || 0) / 2);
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
    if (isSuccess && receipt) {
      let made: Address | undefined;
      try {
        const [log] = parseEventLogs({ abi: abis.factory, eventName: "CircleCreated", logs: receipt.logs }) as any[];
        made = log?.args.circle;
      } catch {}
      if (made && circleName.trim()) saveCircleName(made, circleName);
      onCreated(made);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSuccess, receipt]);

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

  /** The typed wallets in order, or null after saying what is wrong with them. */
  function checkMembers(): { normalized: Address[] } | null {
    const fail = (e: string) => { setError(e); return null; };
    setError(null);
    const order = members
      .map((s) => s.trim())
      .filter(Boolean);
    if (order.length < 2) return fail(t.create.errMinMembers);
    // Accept any-case addresses (don't require a checksum), then normalize.
    const invalid = order.find((a) => !isAddress(a, { strict: false }));
    if (invalid) return fail(t.create.errInvalidAddr.replace("{addr}", invalid));
    const normalized = order.map((a) => getAddress(a)) as Address[];
    const lower = normalized.map((a) => a.toLowerCase());
    if (new Set(lower).size !== lower.length)
      return fail(t.create.errDuplicateAddr);
    return { normalized };
  }

  function submit() {
    setError(null);
    if (byLink) return void makeInvite();
    const checked = checkMembers();
    if (!checked) return;
    const { normalized } = checked;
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

  const n = byLink ? Number(seats) : members.length;
  const count = (v: number) => setSeats(String(Math.min(MOST, Math.max(2, v))));
  const won = (v: number) => `${v.toLocaleString("en-US")} mKRW`;
  const length = LENGTHS.find(([, m]) => String(m) === minutes);
  const [custom, setCustom] = useState(false);
  const busy = isPending || mining || invite.busy;
  const ready = [n >= 2, Number(amount) > 0 && Number(minutes) > 0, true][step];
  const say = (x: string) => x.replace("{n}", String(n)).replace("{amount}", won(Number(amount))).replace("{pot}", won(Number(amount) * n)).replace("{bond}", won(Number(bond)))
    .replace("{length}", length ? t.make.lasts[length[0]] : t.invite.minutes.replace("{n}", minutes));

  // On a phone the next step would otherwise open halfway down.
  const form = useRef<HTMLFormElement>(null);
  const go = (to: number) => { setStep(to); form.current?.scrollIntoView({ block: "start" }); };

  return (
    <form ref={form} className="card make" onSubmit={(e) => { e.preventDefault(); if (!ready || (step === 0 && !byLink && !checkMembers())) return; if (step < 2) go(step + 1); else submit(); }}>
      <div className="make-table">
        <Table label={t.detail.tableLabel} fill={step === 0 ? 0 : 1} amount={step === 0 ? n : (Number(amount) * n).toLocaleString("en-US")} caption={step === 0 ? t.make.seatsCaption : t.make.potCaption}
          seats={Array.from({ length: n }, (_, i) => ({ id: String(i), name: byLink ? (i === 0 ? t.invite.you : t.make.friend) : members[i].slice(-4).toUpperCase(), state: i === 0 || step > 0 ? "in" : "empty" }))} />
      </div>
      <div className="make-step">
        <p className="make-count">{t.make.stepOf.replace("{n}", String(step + 1))}</p>
        <h2>{t.make.titles[step]}</h2>

        {step === 0 && (<>
          <label htmlFor="cname">{t.create.circleNameLabel}</label>
          <input id="cname" type="text" maxLength={NAME_MAX} placeholder={t.create.circleNamePlaceholder} value={circleName} onChange={(e) => setCircleName(e.target.value)} />
          {byLink ? (<>
            <label htmlFor="seats">{t.create.seatsLabel}</label>
            <div className="stepper">
              <button type="button" className="icon-btn" aria-label={t.make.fewer} disabled={n <= 2} onClick={() => count(n - 1)}>−</button>
              <input id="seats" inputMode="numeric" value={seats} onChange={(e) => setSeats(e.target.value.replace(/\D/g, "").slice(0, 2))} onBlur={() => count(n)} />
              <button type="button" className="icon-btn" aria-label={t.make.more} disabled={n >= MOST} onClick={() => count(n + 1)}>+</button>
            </div>
            <p className="notice">{t.create.modeLinkDesc}</p>
          </>) : (<>
      <div className="label-row">
        <label>{t.create.memberWalletsLabel}</label>
        {address && (
          <button type="button" className="chip-btn" onClick={addMyWallet} disabled={alreadyIn}>
            {alreadyIn ? (<><IconCheck size={12} /> {t.create.addedMyWallet}</>) : t.create.addMyWallet}
          </button>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "8px", marginBottom: "16px" }}>
        {members.map((val, idx) => (
          <div key={idx} style={{ display: "flex", gap: "8px", alignItems: "center" }}>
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
                  ? (<><IconCheck size={12} /> {t.create.verified}</>)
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
                style={{ padding: 0, width: "44px", height: "44px", flexShrink: 0, display: "inline-flex", justifyContent: "center", alignItems: "center" }}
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
          {hasInvites && <button type="button" className="plain-btn" onClick={() => setMode(byLink ? "list" : "link")}>{byLink ? t.make.useAddresses : t.make.useLink}</button>}
        </>)}

        {step === 1 && (<>
          <label htmlFor="amount">{t.create.contributionLabel}</label>
          <input id="amount" inputMode="numeric" value={fmtNum(amount)} onChange={(e) => setAmount(rawNum(e.target.value))} />
          <label id="len">{t.make.lengthLabel}</label>
          <div className="chips" role="group" aria-labelledby="len">
            {LENGTHS.map(([k, m]) => <button key={k} type="button" aria-pressed={!custom && minutes === String(m)} onClick={() => { setCustom(false); setMinutes(String(m)); }}>{t.make.lengths[k]}</button>)}
            <button type="button" aria-pressed={custom} onClick={() => setCustom(true)}>{t.make.other}</button>
          </div>
          {custom && (<><label htmlFor="mins">{t.create.roundLengthLabel}</label><input id="mins" inputMode="numeric" value={minutes} onChange={(e) => setMinutes(rawNum(e.target.value))} /></>)}
          <label htmlFor="bond">{t.create.bondLabel}</label>
          <input id="bond" inputMode="numeric" value={fmtNum(bond)} onChange={(e) => setBond(rawNum(e.target.value))} />
          <p className="notice">{t.make.bondWhy}</p>
        </>)}

        {step === 2 && (<>
          <ul className="plain make-sum">{t.make.sum.map((x) => <li key={x}>{say(x)}</li>)}</ul>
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
          <p className="sub" style={{ margin: "4px 0 0 28px" }}>
            {t.create.verifiedOnlyDesc}{" "}
            <a href={DOJANG_VERIFY_URL} target="_blank" rel="noreferrer">{t.create.getVerified}</a>
          </p>
        </div>
      )}

        </>)}

        <div className="row make-act">
          {step > 0 && <button type="button" className="ghost" onClick={() => go(step - 1)} disabled={busy}>{t.make.back}</button>}
          {step < 2 ? <button disabled={!ready}>{t.make.next}</button> : (
            <button disabled={busy || factoryLoading || decimals === undefined}>
              {isPending || invite.busy ? t.create.confirmWallet : mining ? t.create.creating : byLink ? t.create.openInviteBtn : t.create.createBtn}
            </button>
          )}
          <TxLink hash={hash} />
        </div>
        {(error ?? invite.error) && <p className="notice bad" role="alert">{error ?? invite.error}</p>}
      </div>
    </form>
  );
}
