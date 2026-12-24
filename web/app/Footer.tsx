"use client";

import { giwaTestnet } from "@/lib/chain";
import { useTranslation } from "@/lib/i18n";
import { DOCS_URL } from "./TopBar";
import { ThemeSwitcher } from "./ThemeSwitcher";

export function Footer() {
  const { t } = useTranslation();
  return (
    <footer>
      <p>{t.footer.testnet.replace("{chain}", giwaTestnet.name)}</p>
      <nav aria-label="Footer">
        <a href={DOCS_URL} target="_blank" rel="noreferrer">{t.topBar.docs}</a>
        <a href={giwaTestnet.blockExplorers.default.url} target="_blank" rel="noreferrer">{t.footer.explorer}</a>
        <a href={process.env.NEXT_PUBLIC_REPO_URL ?? "https://github.com/ritesh59697/JJAN"} target="_blank" rel="noreferrer">GitHub</a>
        <a href={process.env.NEXT_PUBLIC_AUTHOR_URL ?? "https://x.com/Ritesh5969"} target="_blank" rel="noreferrer">{t.footer.builtBy}</a>
        <a href={process.env.NEXT_PUBLIC_PROGRAM_URL ?? "https://giwa.io/gasok"} target="_blank" rel="noreferrer">{t.footer.program}</a>
      </nav>
      <ThemeSwitcher />
    </footer>
  );
}
