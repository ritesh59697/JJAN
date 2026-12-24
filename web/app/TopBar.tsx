"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAccount } from "wagmi";
import { NOT_DEPLOYED } from "@/lib/contracts";
import { useTranslation } from "@/lib/i18n";
import { Connect } from "./Connect";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { ThemeSwitcher } from "./ThemeSwitcher";

export const DOCS_URL = process.env.NEXT_PUBLIC_DOCS_URL ?? "https://ritesh5969.gitbook.io/jjan-docs/";

export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden style={{ display: "block" }}>
      <circle cx="50" cy="54" r="34" fill="none" stroke="currentColor" strokeWidth="11" />
      <circle cx="50" cy="20" r="13" fill="var(--jade)" stroke="var(--ground)" strokeWidth="6" />
    </svg>
  );
}

export function TopBar() {
  const path = usePathname();
  const home = path === "/";
  const { isConnected } = useAccount();
  const { t } = useTranslation();
  return (
    <header className="topbar">
      <Link className="brand" href="/"><Mark /> Jjan <span lang="ko">짠</span></Link>
      {home && (
        <nav className="topnav" aria-label="Main">
          <a href="#how">{t.topBar.howItWorks}</a>
          <a href="#new">{t.news.title}</a>
          <a href="#faq">{t.topBar.faq}</a>
          <a href={DOCS_URL} target="_blank" rel="noreferrer">{t.topBar.docs}</a>
        </nav>
      )}
      <div className="topbar-end">
        <ThemeSwitcher />
        <LanguageSwitcher />
        {/* Nothing to connect for yet on the home and practice pages. */}
        {(home || path === "/practice") && !isConnected ? <Link className="btn small" href="/dashboard">{t.landing.appBtn}</Link> : <Connect />}
      </div>
    </header>
  );
}

// Shown when the contract addresses haven't been configured.
export function NotWiredNotice() {
  const { t } = useTranslation();
  if (!NOT_DEPLOYED) return null;
  return (
    <div className="card">
      <h2>{t.topBar.notWiredTitle}</h2>
      <p className="sub">{t.topBar.notWiredDesc}</p>
    </div>
  );
}
