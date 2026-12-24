"use client";

import { useId, type CSSProperties, type ReactNode } from "react";
import { Bowl, Brass, Coin } from "./Bowl";
import { IconCheck, IconClose } from "./icons";

export type Seat = {
  id: string;
  name: string;
  state: "empty" | "in" | "paid" | "missed";
  isNext?: boolean; // gets this round's pot
  isDone?: boolean; // already had their turn
};
export type Flow = { key: string; seats: number[]; out?: boolean };

const HANDFUL = [0, 1, 2, 3, 4]; // coins that fly for one payment

/** The table seen from above: members sit in payout order, clockwise from the top, around
 *  the bowl that holds the pot. `flow` moves coins from seats to the bowl, or from the bowl
 *  to a seat. Change its key to play it again. */
export function Table({ seats, amount, caption, fill, flow, label, note, mini }: {
  seats: Seat[]; amount: ReactNode; caption: ReactNode; fill: number; flow?: Flow; label: string; note?: ReactNode; mini?: boolean; // no names or amount, for cards
}) {
  const brass = useId().replace(/:/g, "");
  const at = (i: number): CSSProperties => {
    const a = (i / seats.length) * 2 * Math.PI - Math.PI / 2;
    return { "--x": Math.cos(a).toFixed(4), "--y": Math.sin(a).toFixed(4) } as CSSProperties;
  };
  return (
    <div className="table-set">
      <div className={`table ${mini ? "mini" : seats.length > 6 ? "many" : ""}`} role="group" aria-label={label}>
        <div className="table-ring" />
        <Bowl fill={fill} />
        <svg width="0" height="0" className="defs" aria-hidden><defs><Brass id={brass} /></defs></svg>
        {flow?.seats.map((i) => HANDFUL.map((k) => (
          <svg key={`${flow.key}-${i}-${k}`} className={`coin ${flow.out ? "out" : ""}`} viewBox="-16 -16 32 32" style={{ ...at(i), "--k": k } as CSSProperties} aria-hidden><Coin id={brass} /></svg>
        )))}
        <ol>
          {seats.map((s, i) => (
            <li key={s.id} className={`seat ${s.state} ${s.isNext ? "next" : ""} ${s.isDone ? "done" : ""}`} style={at(i)}>
              <span className="seat-face">
                {!mini && i + 1}
                {s.isDone && <svg className="seat-got" viewBox="-16 -16 32 32" aria-hidden><Coin id={brass} /></svg>}
                {s.state === "paid" && <b className="seat-mark"><IconCheck size={mini ? 8 : 12} /></b>}
                {s.state === "missed" && <b className="seat-mark bad"><IconClose size={12} /></b>}
              </span>
              <span className={mini ? "sr" : "seat-name"}>{s.name}</span>
            </li>
          ))}
        </ol>
      </div>
      {!mini && <p className="pot"><span className="pot-n">{amount}</span> <span className="pot-l">{caption}</span></p>}
      {note}
    </div>
  );
}
