// Changing wallets: connect, disconnect, connect again, several times, without a reload.
// The pretend wallet acts like Rabby: it is both window.ethereum and an announced wallet,
// and it says when its accounts change. Nothing is signed or sent.
// Env: PLAYWRIGHT_FROM and CHROME as in e2e.mjs. APP is optional and may be the live site.
import { createRequire } from "module";
import { randomBytes } from "crypto";
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM + "/")("playwright-core");
const APP = process.env.APP ?? "http://localhost:3006";
const wallets = [1, 2, 3].map(() => "0x" + randomBytes(20).toString("hex"));
const b = await chromium.launch({ executablePath: process.env.CHROME });
let bad = 0;
// joined, left: how many ms after its answer the wallet tells the page about the change.
// Below zero means before the answer. Rabby tells late on connect and early on disconnect.
await Promise.all([["like Rabby, computer", 1280, 40, -5], ["like Rabby, phone", 390, 40, -5], ["all early", 1280, -5, -5], ["all late", 1280, 60, 60],
  ["very late", 1280, 400, 400], ["slow to answer", 1280, 40, -200]].map(async ([name, w, joined, left]) => {
  const lag = Math.max(joined, Math.abs(left));
  const c = await b.newContext({ viewport: { width: w, height: 800 }, locale: "en-US" });
  await c.addInitScript(({ wallets, joined, left }) => {
    const on = {}, chain = "0x164ce"; let open = JSON.parse(sessionStorage.getItem("open") ?? "[]");
    window.__next = wallets[0]; window.__refuse = false; window.__asked = 0;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const tell = async (a, ms) => { open = a; sessionStorage.setItem("open", JSON.stringify(a)); const go = () => (on.accountsChanged ?? []).slice().forEach((f) => f(a)); if (ms > 0) setTimeout(go, ms); else { go(); await wait(-ms); } };
    const make = () => ({ isRabby: true, isMetaMask: true,
      on(n, f) { (on[n] ??= []).push(f); }, removeListener(n, f) { on[n] = (on[n] ?? []).filter((x) => x !== f); },
      async request({ method }) {
        if (method === "eth_chainId") return chain;
        if (method === "eth_accounts") return open;
        if (method === "wallet_revokePermissions") { await tell([], left); return null; }
        if (method === "wallet_requestPermissions" || method === "eth_requestAccounts") {
          window.__asked++; await wait(150);
          if (window.__refuse) throw Object.assign(new Error("User rejected the request."), { code: 4001 });
          await tell([window.__next], joined);
          return method === "eth_requestAccounts" ? open : [{ parentCapability: "eth_accounts", caveats: [{ type: "restrictReturnedAccounts", value: open }] }];
        }
        throw Object.assign(new Error("unsupported"), { code: 4200 });
      } });
    window.ethereum = make();
    const detail = Object.freeze({ info: { uuid: crypto.randomUUID(), name: "Rabby Wallet", icon: "data:image/svg+xml,<svg/>", rdns: "io.rabby" }, provider: make() });
    const say = () => window.dispatchEvent(new CustomEvent("eip6963:announceProvider", { detail }));
    addEventListener("eip6963:requestProvider", say); say();
  }, { wallets, joined, left });
  const p = await c.newPage(); p.setDefaultTimeout(8000);
  const errs = []; p.on("pageerror", (e) => errs.push(e.message.slice(0, 200)));
  const top = p.locator(".wallet-trigger"), connect = p.getByRole("button", { name: /^connect wallet$/i });
  const shows = (a) => p.waitForFunction((h) => document.querySelector(".wallet-trigger")?.textContent.toLowerCase().startsWith(h), a.slice(0, 6));
  const leave = async () => { await top.click(); await p.locator(".disconnect-btn").click(); await connect.first().waitFor(); await p.waitForTimeout(lag + 300); if (await top.count()) throw new Error("came back by itself"); };
  let at = "open the page";
  try {
    await p.goto(APP + "/dashboard"); await connect.first().waitFor();
    for (const [i, a] of [...wallets, wallets[0]].entries()) {
      at = `connect ${i + 1}`; await p.evaluate((x) => { window.__next = x; }, a);
      await connect.first().click(); await shows(a);
      at = `disconnect ${i + 1}`; await p.waitForTimeout(lag + 100); await leave();
    }
    at = "close the wallet window, then try again";
    await p.evaluate(() => { window.__refuse = true; }); const n = await p.evaluate(() => window.__asked);
    await connect.first().click(); await p.waitForFunction((x) => window.__asked > x, n); await connect.first().waitFor();
    await p.evaluate(() => { window.__refuse = false; }); await connect.first().click(); await shows(wallets[0]);
    at = "stay connected after a reload"; await p.waitForTimeout(lag + 100); await p.reload(); await shows(wallets[0]);
    at = "disconnect after a reload"; await leave();
    at = "stay disconnected after a reload"; await p.reload(); await connect.first().waitFor(); await p.waitForTimeout(lag + 500);
    if (await top.count()) throw new Error("connected by itself");
    if (errs.length) throw new Error("page errors: " + errs.join(" / "));
    console.log("PASS", name);
  } catch (e) { bad++; console.log("FAIL", name, "|", at, "|", e.message.split("\n")[0]); }
}));
await b.close(); process.exit(bad ? 1 : 0);
