"use client";

import { useEffect, useState } from "react";
import { useTheme } from "next-themes";
import { useTranslation } from "@/lib/i18n";
import { IconSun, IconMoon } from "./icons";

/** One button: light to dark and back. The site follows the device until it is pressed, and
 *  follows it again once the choice matches the device. */
export function ThemeSwitcher() {
  const { resolvedTheme, systemTheme, setTheme } = useTheme();
  const { t } = useTranslation();
  // The theme is unknown on the server, so the icon waits for the first client render.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const next = resolvedTheme === "dark" ? "light" : "dark";
  const label = next === "dark" ? t.topBar.toDark : t.topBar.toLight;
  return (
    <button type="button" className="theme-btn" aria-label={mounted ? label : undefined} title={mounted ? label : undefined} onClick={() => setTheme(next === systemTheme ? "system" : next)}>
      {mounted && (next === "dark" ? <IconMoon size={18} /> : <IconSun size={18} />)}
    </button>
  );
}
