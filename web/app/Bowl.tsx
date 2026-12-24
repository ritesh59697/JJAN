import { useId, type CSSProperties } from "react";

export const COINS = 15; // coins in a full bowl

/** Yeopjeon, the old Korean coin with a square hole. */
export function Coin({ id }: { id: string }) {
  return (
    <>
      <path d="M0-15a15 15 0 1 0 0 30a15 15 0 1 0 0-30ZM-4.5-4.5h9v9h-9Z" fillRule="evenodd" fill="#1c1206" opacity="0.35" transform="translate(1.5 3)" />
      <path d="M0-15a15 15 0 1 0 0 30a15 15 0 1 0 0-30ZM-4.5-4.5h9v9h-9Z" fillRule="evenodd" fill={`url(#${id})`} stroke="#7a5419" strokeWidth="1" />
      <circle r="12" fill="none" stroke="#7a5419" strokeOpacity="0.55" />
      <path d="M-6-6h12v12h-12Z" fill="none" stroke="#f6dc9a" strokeOpacity="0.7" />
    </>
  );
}
export const Brass = ({ id }: { id: string }) => (
  <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stopColor="#f0cf7f" /><stop offset="0.5" stopColor="#cf9f45" /><stop offset="1" stopColor="#a87729" />
  </linearGradient>
);

// Coins settle from the middle outwards, each turned a little differently.
const PLACES = Array.from({ length: COINS }, (_, i) => {
  const r = 60 * Math.sqrt((i + 0.4) / COINS), a = i * 2.39996;
  return { x: Math.round(r * Math.cos(a) * 10) / 10, y: Math.round(r * Math.sin(a) * 10) / 10, turn: (i * 47) % 90 };
});

/** A celadon bowl seen from above. `fill` is how much of the full pot is in it, 0 to 1. */
export function Bowl({ fill }: { fill: number }) {
  const id = useId().replace(/:/g, "");
  const n = Math.round(Math.min(1, Math.max(0, fill)) * COINS);
  return (
    <svg className="bowl" viewBox="-100 -100 200 200" aria-hidden>
      <defs>
        <Brass id={`${id}c`} />
        <linearGradient id={`${id}r`} x1="0.15" y1="0.1" x2="0.85" y2="0.95"><stop offset="0" stopColor="#e3efe3" /><stop offset="0.45" stopColor="#a9cbb4" /><stop offset="1" stopColor="#6f9c85" /></linearGradient>
        <radialGradient id={`${id}w`} cx="0.54" cy="0.6" r="0.62"><stop offset="0" stopColor="#a5cab3" /><stop offset="0.6" stopColor="#86b39b" /><stop offset="1" stopColor="#4c7a67" /></radialGradient>
      </defs>
      <circle r="97" fill={`url(#${id}r)`} />
      <circle r="84" fill={`url(#${id}w)`} />
      <g fill="none" stroke="#35604f" strokeOpacity="0.28" strokeWidth="0.8">
        <path d="M-80-14l19 9 8 21 22 12 5 25 19 25M-26 28l27-13 9-26 25-9 11-27 21-11M10-11l-23-14-7-26 9-27M45-20l12 21 25 7M-13-25l-29 4-19 16M1 15l16 23 25 9 8 22" />
      </g>
      <path d="M-73-30A79 79 0 0 1-22-76" fill="none" stroke="#f4fbf3" strokeOpacity="0.55" strokeWidth="5" strokeLinecap="round" />
      {PLACES.map((p, i) => (
        <g key={i} transform={`translate(${p.x} ${p.y}) rotate(${p.turn})`}>
          <g className={`bowl-coin ${i < n ? "on" : ""}`} style={{ "--i": i % 5 } as CSSProperties}><Coin id={`${id}c`} /></g>
        </g>
      ))}
    </svg>
  );
}
