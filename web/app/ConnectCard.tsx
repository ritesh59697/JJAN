"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useTranslation } from "@/lib/i18n";
import { WALLET_APP, isPhone, walletAppUrl } from "@/lib/walletApp";
import { Connect, CONNECT_FAILED, type ConnectProblem } from "./Connect";
import { IconArrowUpRight, IconCheck } from "./icons";

/** Asks for a wallet, and says what to do when this browser has none. */
export function ConnectCard({ title, desc, invite }: { title: string; desc: string; invite?: boolean }) {
  const { t } = useTranslation();
  const w = t.wallet;
  const [problem, setProblem] = useState<ConnectProblem>();
  const [copied, setCopied] = useState<"yes" | "no">();
  const help = useRef<HTMLDivElement>(null);

  // The button in the top bar reports here too.
  useEffect(() => {
    const onFail = (e: Event) => setProblem((e as CustomEvent<ConnectProblem>).detail);
    window.addEventListener(CONNECT_FAILED, onFail);
    return () => window.removeEventListener(CONNECT_FAILED, onFail);
  }, []);
  useEffect(() => {
    if (problem === "none") help.current?.focus();
  }, [problem]);

  // Some browsers inside chat apps have no clipboard at all, which throws instead of rejecting.
  const copy = () => Promise.resolve().then(() => navigator.clipboard.writeText(window.location.href)).then(() => setCopied("yes"), () => setCopied("no"));

  return (
    <div className="card">
      <h2>{title}</h2>
      <p className="sub">{desc}</p>
      {problem !== "none" ? (
        <>
          <Connect />
          {problem === "other" && <p className="notice bad" role="alert">{w.failed}</p>}
        </>
      ) : (
        <div className="no-wallet" ref={help} tabIndex={-1} role="alert">
          <h3>{w.noneTitle}</h3>
          {isPhone() ? (
            <>
              <p>{w.nonePhone}</p>
              <ol>
                <li>
                  <span>{invite ? w.stepCopyInvite : w.stepCopy}</span>
                  <button onClick={copy}>{copied === "yes" ? <><IconCheck /> {w.copied}</> : w.copy}</button>
                  {copied === "no" && <span className="notice">{w.copyFailed}</span>}
                </li>
                <li>
                  <span>{w.stepOpen}</span>
                  <a className="btn ghost" href={walletAppUrl()}>{w.openApp.replace("{app}", WALLET_APP.name)} <IconArrowUpRight /></a>
                </li>
                <li><span>{invite ? w.stepPasteInvite : w.stepPaste}</span></li>
              </ol>
            </>
          ) : (
            <>
              <p>{w.noneDesktop.replace("{app}", WALLET_APP.name)}</p>
              <button onClick={() => window.location.reload()}>{w.reload}</button>
            </>
          )}
          <p className="notice">{w.noneYet} <Link href="/practice">{t.landing.tryBtn}</Link></p>
        </div>
      )}
    </div>
  );
}
