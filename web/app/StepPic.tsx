import { IconCheck } from "./icons";
import { Brass, Coin, Bowl } from "./Bowl";

const Link = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4L12 5.6M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4L12 18.4" />
  </svg>
);

/** One picture per step, made of the same things as the table: plates, coins and the bowl. */
export function StepPic({ step }: { step: number }) {
  const id = `step${step}`;
  const coin = (n: number) => (
    <svg className={`pic-coin c${n}`} viewBox="-16 -16 32 32"><Coin id={id} /></svg>
  );
  return (
    <div className="step-pic" aria-hidden>
      <svg width="0" height="0" className="defs"><defs><Brass id={id} /></defs></svg>
      {step === 0 && <span className="pic-msg"><Link /> jjan/join</span>}
      {step === 1 && <span className="pic-row">{[1, 2, 3].map((n) => <span key={n} className={`seat-face ${n === 1 ? "lit" : ""}`}>{n}</span>)}</span>}
      {step === 2 && <span className="pic-row"><span className="seat-face big">{coin(1)}<b className="seat-mark"><IconCheck size={12} /></b></span></span>}
      {step === 3 && <><Bowl fill={1} />{coin(2)}{coin(3)}</>}
    </div>
  );
}
