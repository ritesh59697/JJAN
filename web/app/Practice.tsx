"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { PRACTICE, YOU, close, join, pay, potOf, skip, start, type Practice as State } from "@/lib/practice";
import { useTranslation } from "@/lib/i18n";
import { Table, type Flow } from "./Table";

const BEAT = 650; // ms between friends paying, long enough to follow
const num = (v: number) => v.toLocaleString("en-US");

// The home page opens on a table in use: two friends have paid, you are about to.
const opening = () => [0, 2].reduce(pay, join(start()));
const everyonePays = (v: State) => PRACTICE.seats.reduce((x, _, i) => pay(x, i), v);
// Then, once: you pay, Minji gets the pot, and everyone pays again for your turn.
const OPENING = [
  { at: 900, next: (v: State) => pay(v, YOU), seats: [YOU] },
  { at: 2500, next: close, seats: [0], out: true },
  { at: 4100, next: everyonePays, seats: PRACTICE.seats.map((_, i) => i) },
];

/** A whole circle in about a minute with no wallet. Labelled as practice at all times.
 *  On the home page `head` and `intro` stand beside the table until the visitor plays. */
export function Practice({ head, intro }: { head?: ReactNode; intro?: (play: () => void) => ReactNode }) {
  const { t } = useTranslation();
  const p = t.practice;
  const [s, setS] = useState<State>(intro ? opening : start);
  const [playing, setPlaying] = useState(!intro);
  const [flow, setFlow] = useState<Flow>();
  const [busy, setBusy] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!playing) {
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) setS((v) => OPENING.reduce((x, o) => o.next(x), v));
      else timers.current = OPENING.map((o) => setTimeout(() => {
        setS(o.next);
        setFlow({ key: `open${o.at}`, seats: o.seats, out: o.out });
      }, o.at));
    }
    return () => timers.current.forEach(clearTimeout);
  }, [playing]);
  const play = () => {
    setPlaying(true);
    setFlow(undefined);
    setS(start());
  };
  // On a phone, bring the table and the buttons onto one screen when play begins.
  const say = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (intro && playing && say.current && say.current.getBoundingClientRect().bottom > window.innerHeight) stage.current?.scrollIntoView();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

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
  const words = !s.joined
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
    <div className={`practice ${head ? "with-head" : ""}`} data-round={s.round} data-playing={playing}>
      {head}
      <div className="practice-table" ref={stage}>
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
          fill={potOf(s) / (PRACTICE.contribution * total)}
          amount={num(potOf(s))}
          caption={finished ? p.potDone : p.pot.replace("{n}", String(s.round + 1)).replace("{total}", String(total))}
          note={<p className="practice-flag"><strong>{p.flag}</strong> {p.flagDesc}</p>}
        />
      </div>
      {!playing && intro ? intro(play) : (
        <div className="practice-say" aria-live="polite" ref={say}>
          <h3>{fill(words.h)}</h3>
          <p>{fill(words.d)}</p>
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
      )}
    </div>
  );
}
