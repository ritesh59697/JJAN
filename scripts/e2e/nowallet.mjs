// Connect wallet in a browser that has none must always say something, on phone and desktop.
import { createRequire } from "module";
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM + "/")("playwright-core");
const b = await chromium.launch({ executablePath: process.env.CHROME });
await Promise.all([["en", 320, true, 0], ["ko", 390, true, 1], ["en", 1280, false, 1]].map(async ([lang, w, phone, which]) => {
  const c = await b.newContext({ viewport: { width: w, height: 800 }, isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1 });
  await c.addInitScript((l) => localStorage.setItem("jjan_language", l), lang);
  const p = await c.newPage(); p.setDefaultTimeout(12000);
  await p.goto("http://localhost:3006/dashboard");
  const connect = p.getByRole("button", { name: /connect wallet|지갑 연결/i }); await connect.nth(1).waitFor();
  await connect.nth(which).click(); // 0 is the one in the top bar
  await p.locator(".no-wallet").waitFor();
  const app = phone ? await p.locator(".no-wallet a.btn").getAttribute("href") : "none";
  if (phone && !app.endsWith("/dashboard")) throw new Error("bad wallet app link " + app);
  if (!phone && (await p.locator(".no-wallet li").count())) throw new Error("desktop shows phone steps");
  const over = await p.evaluate(() => document.documentElement.scrollWidth) - w; // not innerWidth, which grows with the page on phones
  if (over > 0) throw new Error(`overflow ${over}`);
  if (phone) { // a chat app browser without a clipboard still has to answer
    await p.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
    await p.locator(".no-wallet li button").click(); await p.locator(".no-wallet li .notice").waitFor();
  }
  await p.screenshot({ path: `${process.env.OUT}/nowallet-${lang}-${w}.png`, fullPage: true });
  console.log("ok ", lang, w, phone ? "phone" : "desktop", "|", await p.locator(".no-wallet h3").innerText(), "|", app);
}));
await b.close();
