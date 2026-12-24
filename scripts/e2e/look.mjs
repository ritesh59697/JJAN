import { createRequire } from "module";
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM + "/")("playwright-core");
const b = await chromium.launch({ executablePath: process.env.CHROME }), OUT = process.env.OUT, A = "http://localhost:3006";
const errs = [];
const shots = await Promise.all([["en", 390, "light"], ["ko", 390, "light"], ["en", 1440, "light"], ["en", 390, "dark"], ["ko", 1440, "light"]].map(async ([lang, w, theme]) => {
  const c = await b.newContext({ viewport: { width: w, height: w < 500 ? 844 : 900 }, deviceScaleFactor: 1, colorScheme: theme, reducedMotion: "reduce" });
  await c.addInitScript((l) => localStorage.setItem("jjan_language", l), lang);
  const p = await c.newPage(); p.on("console", (m) => m.type() === "error" && errs.push(m.text().slice(0, 200))); p.on("pageerror", (e) => errs.push(e.message.slice(0, 200)));
  await p.goto(A, { waitUntil: "networkidle" }); await p.evaluate(() => document.fonts.ready);
  const over = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await p.screenshot({ path: `${OUT}/home-${lang}-${w}-${theme}.png`, fullPage: true });
  await p.screenshot({ path: `${OUT}/fold-${lang}-${w}-${theme}.png` });
  return `${lang} ${w} ${theme} overflow ${over}`;
}));
console.log(shots.join("\n"), [...new Set(errs)]);
await b.close();
