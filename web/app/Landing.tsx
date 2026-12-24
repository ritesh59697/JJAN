"use client";

import Link from "next/link";
import { giwaTestnet } from "@/lib/chain";
import { addresses, factories, NOT_DEPLOYED } from "@/lib/contracts";
import { NEWS } from "@/lib/news";
import { PROOF } from "@/lib/proof";
import { useTranslation } from "@/lib/i18n";
import { IconArrowRight, IconArrowUpRight } from "./icons";
import { Practice } from "./Practice";
import { Footer } from "./Footer";
import { Bowl } from "./Bowl";
import { StepPic } from "./StepPic";

const site = giwaTestnet.blockExplorers.default.url;
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
const num = (v: number) => v.toLocaleString("en-US");

export function Landing() {
  const { t, language } = useTranslation();
  const l = t.landing;
  const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString(language === "ko" ? "ko-KR" : "en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });

  return (
    <main>
      <div className="hero" id="practice">
        <Practice
          head={<h1>{l.h1a} <span>{l.h1b}</span></h1>}
          intro={(play) => (
            <div className="hero-intro">
              <p className="lead">{l.lead}</p>
              <div className="cta">
                <button onClick={play}>{l.tryBtn} <IconArrowRight /></button>
                <Link className="btn ghost" href="/dashboard">{l.appBtn}</Link>
                <a className="btn ghost only-phone" href="#new">{t.news.title}</a>
              </div>
            </div>
          )}
        />
      </div>

      <section id="how">
        <h2>{l.howTitle}</h2>
        <ol className="steps">
          {l.steps.map((s, i) => (
            <li key={s.h}><StepPic step={i} /><h3>{s.h}</h3><p>{s.d}</p></li>
          ))}
        </ol>
      </section>

      <section className="band" id="proof">
        <div>
          <Bowl fill={PROOF.payout / PROOF.fullPot} />
          <h2>{l.proofTitle}</h2>
          <p className="sub">{l.proofDesc.replace("{payout}", num(PROOF.payout)).replace("{full}", num(PROOF.fullPot))}</p>
          <a className="link" href={`${site}/address/${PROOF.circle}`} target="_blank" rel="noreferrer">{l.proofLink} <IconArrowUpRight /></a>
        </div>
        <ul className="ledger">
          {PROOF.events.map((e, i) => (
            <li key={i} className={e.kind}>
              <span className="mono">{short(e.who)}</span>
              <span>{l.proofKinds[e.kind]}</span>
              <a className="mono" href={`${site}/tx/${e.tx}`} target="_blank" rel="noreferrer" aria-label={`${l.proofKinds[e.kind]} ${num(e.amount)}`}>{num(e.amount)} <IconArrowUpRight /></a>
            </li>
          ))}
        </ul>
      </section>

      <section className="split" id="safety">
        <div>
          <h2>{l.safeTitle}</h2>
          <ul className="plain">{l.safe.map((s) => <li key={s.h}><h3>{s.h}</h3><p>{s.d}</p></li>)}</ul>
        </div>
        <div>
          <h2>{l.limitTitle}</h2>
          <div>
          <ul className="plain">{l.limits.map((s) => <li key={s.h}><h3>{s.h}</h3><p>{s.d}</p></li>)}</ul>
          {!NOT_DEPLOYED && (
            <ul className="contracts">
              {([[l.cFactory, addresses.factory], [l.cScore, addresses.reputation], [l.cToken, addresses.mkrw], ...factories.slice(1).map((f) => [l.cOld, f] as const)] as const).map(([name, a]) => (
                <li key={a}><span>{name}</span><a className="mono" href={`${site}/address/${a}`} target="_blank" rel="noreferrer">{short(a)}</a></li>
              ))}
            </ul>
          )}
          </div>
        </div>
      </section>

      <section id="new">
        <h2>{t.news.title}</h2>
        <ol className="news">
          {NEWS.map((n) => (
            <li key={n.id}>
              <span className="when">{n.date ? <time dateTime={n.date}>{day(n.date)}</time> : t.news.soon}</span>
              <div>
                <h3>{t.news.items[n.id].h}</h3>
                <p>{t.news.items[n.id].d}</p>
                {n.contract && <a className="link" href={`${site}/address/${n.contract}`} target="_blank" rel="noreferrer">{t.news.contract} <IconArrowUpRight /></a>}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section id="faq">
        <h2>{l.faqTitle}</h2>
        <div className="faq">
          {l.faq.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}
        </div>
      </section>

      <section className="closing">
        <h2>{l.closingTitle}</h2>
        <Link className="btn" href="/dashboard">{l.appBtn} <IconArrowRight /></Link>
      </section>
      <Footer />
    </main>
  );
}
