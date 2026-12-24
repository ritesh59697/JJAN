"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { PRACTICE, YOU, close, join, pay, potOf, skip, start, type Practice as State } from "@/lib/practice";
import { useTranslation } from "@/lib/i18n";
import { Table } from "./Table";

const BEAT = 650; // ms between friends paying, long enough to follow
const num = (v: number) => v.toLocaleString("en-US");

/** A whole circle in about a minute with no wallet. Labelled as practice at all times. */
export function Practice() {
  const { t } = useTranslation();
  const p = t.practice;
  const [s, setS] = useState<State>(start);
  const [flow, setFlow] = useState<{ key: string; seats: number[]; out?: boolean }>();
  const [busy, setBusy] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const names = [p.minji, t.invite.you, p.jun];
  const total = PRACTICE.seats.length;
  const finished = s.round >= total;
  const youActed = s.paid[YOU] || s.missed[YOU];
  const everyone = s.paid.every((v, i) => v || s.missed[i]);
  const key = (what: string) => `${s.round}${what}${Date.now()}`;

  const act = (paying: boolean) => {
    setBusy(true);
    setS((v) => (paying ? pay(v, YOU) : skip(v, YOU)));
    if (paying) setFlow({ key: key("you"), seats: [YOU] });
    const friends = PRACTICE.seats.map((_, i) => i).filter((i) => i !== YOU);
    timers.current = friends.map((i, k) =>
      setTimeout(() => {
        setS((v) => pay(v, i));
        setFlow({ key: key(`f${i}`), seats: [i] });
        if (k === friends.length - 1) setBusy(false);
      }, BEAT * (k + 1))
    );
  };
  const settle = () => {
    setFlow({ key: key("out"), seats: [s.round], out: true });
    setS(close);
  };
  const again = () => {
    setFlow(undefined);
    setS(start());
  };

  const fill = (x: string) =>
    x.replace("{pay}", num(PRACTICE.contribution)).replace("{bond}", num(PRACTICE.bond)).replace("{pot}", num(PRACTICE.contribution * total))
      .replace("{to}", s.last ? names[s.last.to] : s.round === YOU ? p.toYou : names[s.round] ?? "").replace("{amount}", num(s.last?.amount ?? 0)).replace("{short}", num(s.last?.short ?? 0))
      .replace("{left}", num(s.bonds[YOU])).replace("{in}", num(s.spent)).replace("{out}", num(s.received));

  const skipped = finished && s.bonds[YOU] < PRACTICE.bond;
  const say = !s.joined
    ? { h: p.joinTitle, d: p.joinDesc }
    : finished
    ? skipped ? { h: p.endSkipTitle, d: p.endSkipDesc } : { h: p.endTitle, d: p.endDesc }
    : everyone
    ? { h: p.closeTitle, d: p.closeDesc }
    : youActed
    ? { h: p.waitTitle, d: p.waitDesc }
    : s.round === 0
    ? { h: p.r1Title, d: p.r1Desc }
    : s.round === YOU
    ? { h: p.r2Title, d: p.r2Desc }
    : { h: p.r3Title, d: p.r3Desc };

  return (
    <div className="practice" data-round={s.round}>
      <p className="practice-flag"><strong>{p.flag}</strong> {p.flagDesc}</p>
      <div className="practice-body">
        <Table
          label={p.tableLabel}
          flow={flow}
          seats={PRACTICE.seats.map((id, i) => ({
            id,
            name: names[i],
            state: !s.joined ? (i === YOU ? "empty" : "in") : s.paid[i] ? "paid" : s.missed[i] ? "missed" : "in",
            isNext: i === s.round,
            isDone: i < s.round,
          }))}
        >
          <span className="pot-n">{num(potOf(s))}</span>
          <span className="pot-l">{finished ? p.potDone : p.pot.replace("{n}", String(s.round + 1)).replace("{total}", String(total))}</span>
        </Table>
        <div className="practice-say" aria-live="polite">
          <h3>{fill(say.h)}</h3>
          <p>{fill(say.d)}</p>
          <div className="practice-act">
            {!s.joined ? (
              <button onClick={() => setS(join)}>{fill(p.joinBtn)}</button>
            ) : finished ? (
              <>
                <Link className="btn" href="/dashboard">{p.realBtn}</Link>
                <button className="ghost" onClick={again}>{p.againBtn}</button>
              </>
            ) : everyone ? (
              <button onClick={settle} disabled={busy}>{fill(p.closeBtn)}</button>
            ) : (
              <>
                <button onClick={() => act(true)} disabled={busy || youActed}>{fill(p.payBtn)}</button>
                {s.round > YOU && <button className="ghost" onClick={() => act(false)} disabled={busy || youActed}>{p.skipBtn}</button>}
              </>
            )}
          </div>
          <dl className="practice-sum">
            <div><dt>{p.sumIn}</dt><dd>{num(s.spent)}</dd></div>
            <div><dt>{p.sumOut}</dt><dd>{num(s.received)}</dd></div>
            <div><dt>{p.sumBond}</dt><dd>{num(s.bonds[YOU])}</dd></div>
          </dl>
        </div>
      </div>
    </div>
  );
}
