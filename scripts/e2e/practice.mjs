// Plays the practice circle both ways and proves it sends nothing.
import { createRequire } from "module";
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM + "/")("playwright-core");
const b = await chromium.launch({ executablePath: process.env.CHROME });
await Promise.all([["en", false], ["ko", true]].map(async ([lang, skip]) => {
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await c.addInitScript((l) => localStorage.setItem("jjan_language", l), lang);
  const p = await c.newPage(); const posts = []; p.on("request", (r) => r.method() === "POST" && posts.push(r.url()));
  await p.goto("http://localhost:3006/practice", { waitUntil: "networkidle" });
  const t0 = Date.now(), act = (n = 0) => p.locator(".practice-act > *").nth(n).click(), box = p.locator(".practice");
  const flag = async () => { if (!(await p.locator(".practice-flag").isVisible())) throw new Error("no practice label"); };
  await flag(); await act();
  for (let r = 1; r <= 3; r++) {
    await flag(); await act(r === 3 && skip ? 1 : 0);
    await p.waitForFunction(() => document.querySelectorAll(".seat.paid,.seat.missed").length === 3); await p.waitForTimeout(100);
    if (r === 2) { await p.waitForTimeout(500); await box.screenshot({ path: `${process.env.OUT}/practice-${lang}-r2.png` }); }
    await act(); await p.waitForFunction((r) => document.querySelector(".practice").dataset.round === String(r), r);
  }
  await flag(); await p.waitForTimeout(900);
  await box.screenshot({ path: `${process.env.OUT}/practice-${lang}-end.png` });
  console.log(lang, skip ? "skipped" : "paid", `${Date.now() - t0}ms`, "|", await p.locator(".practice-say h3").innerText(), "|", (await p.locator("dd").allInnerTexts()).join(" / "), "| POSTs:", posts.length);
}));
await b.close();
