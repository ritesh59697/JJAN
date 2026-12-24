"use client";

import { useTranslation } from "@/lib/i18n";

/** Shows the language you can switch to, in that language. */
export function LanguageSwitcher() {
  const { language, setLanguage } = useTranslation();
  const next = language === "en" ? "ko" : "en";
  return (
    <button type="button" className="ghost small" lang={next} onClick={() => setLanguage(next)}>
      {next === "ko" ? "한국어" : "English"}
    </button>
  );
}
