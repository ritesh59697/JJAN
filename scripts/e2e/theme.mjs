import { createRequire } from "module";
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM + "/")("playwright-core");
const b = await chromium.launch({ executablePath: process.env.CHROME });
await Promise.all([["light", 360, "en"], ["dark", 390, "ko"], ["light", 1440, "en"]].map(async ([sys, w, lang]) => {
  const c = await b.newContext({ viewport: { width: w, height: 800 }, colorScheme: sys }); await c.addInitScript((l) => localStorage.setItem("jjan_language", l), lang);
  const p = await c.newPage(), out = [], see = () => p.evaluate(() => [document.documentElement.dataset.theme, localStorage.getItem("theme"), document.querySelector(".theme-btn").getAttribute("aria-label")].join("/"));
  await p.goto("http://localhost:3006", { waitUntil: "networkidle" }); out.push(await see());
  await p.click(".theme-btn"); out.push(await see()); await p.reload({ waitUntil: "networkidle" }); out.push("reload " + await see());
  await p.click(".theme-btn"); out.push(await see());
  for (const path of ["/", "/practice", "/dashboard"]) { await p.goto("http://localhost:3006" + path, { waitUntil: "networkidle" }); out.push(path + " overflow " + await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) + " switch " + await p.locator(".topbar .theme-btn").count()); }
  console.log(sys, w, lang, out.join(" | "));
}));
await b.close();
