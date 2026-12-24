"use client";

import type { CSSProperties, ReactNode } from "react";
import { IconCheck, IconClose } from "./icons";

export type Seat = {
  id: string;
  name: string;
  state: "empty" | "in" | "paid" | "missed";
  isNext?: boolean; // gets this round's pot
  isDone?: boolean; // already had their turn
};

/** The table: members sit in payout order, clockwise from the top, around the pot. The
 *  same ring as the logo, with the mark on whoever is paid this round. `flow` moves coins
 *  from a seat to the pot, or the pot to a seat; change its key to play it again. */
export function Table({ seats, children, flow, label }: { seats: Seat[]; children: ReactNode; flow?: { key: string; seats: number[]; out?: boolean }; label: string }) {
  const at = (i: number): CSSProperties => {
    const a = (i / seats.length) * 2 * Math.PI - Math.PI / 2;
    return { "--x": Math.cos(a).toFixed(4), "--y": Math.sin(a).toFixed(4) } as CSSProperties;
  };
  return (
    <div className={`table ${seats.length > 6 ? "many" : ""}`} role="group" aria-label={label}>
      <div className="table-ring" />
      <div className="table-pot">{children}</div>
      {flow?.seats.map((i) => <i key={`${flow.key}-${i}`} className={`coin ${flow.out ? "out" : ""}`} style={at(i)} aria-hidden />)}
      <ol>
        {seats.map((s, i) => (
          <li key={s.id} className={`seat ${s.state} ${s.isNext ? "next" : ""} ${s.isDone ? "done" : ""}`} style={at(i)}>
            <span className="seat-face">
              {i + 1}
              {s.state === "paid" && <b className="seat-mark"><IconCheck size={11} /></b>}
              {s.state === "missed" && <b className="seat-mark bad"><IconClose size={11} /></b>}
            </span>
            <span className="seat-name">{s.name}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
