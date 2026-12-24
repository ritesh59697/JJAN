// Local only. Needs scripts/local-stack.sh and the web app on port 3006, plus:
//   PLAYWRIGHT_FROM  a node_modules folder that has playwright-core
//   CHROME           path to a Chromium or chrome-headless-shell binary
//   OUT              folder for screenshots
//   OLD_MKRW         the mKRW used by older circles, NEXT_PUBLIC_LEGACY_FACTORIES from cache/local/web.env
//   PART             path (invite to withdraw), old (v1 and v1.1 circles), or empty for both
//   BUSY             optional, share of reads to refuse with a 429, for example 0.4
// Drives the real app in four separate browsers against the local fork.
import { createRequire } from "module";
const require = createRequire(process.env.PLAYWRIGHT_FROM + "/");
const { chromium } = require("playwright-core");
import { execSync } from "child_process";
const RPC = "http://127.0.0.1:8546", APP = "http://localhost:3006", OUT = process.env.OUT, BUSY = Number(process.env.BUSY ?? 0);
const rpc = async (method, params = []) => {
  const r = await (await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json();
  if (r.error) throw new Error(r.error.message); return r.result;
};
const accts = await rpc("eth_accounts");
const [, org, minji, jun, stranger] = accts;
const browser = await chromium.launch({ executablePath: process.env.CHROME });
const errs = [];
async function person(name, addr, mobile = true) {
  const ctx = await browser.newContext({ viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 900 }, deviceScaleFactor: 2, permissions: ["clipboard-read", "clipboard-write"], locale: "en-US" });
  await ctx.addInitScript(({ addr, RPC }) => {
    window.__sent = [];
    window.ethereum = { isMetaMask: true, on() {}, removeListener() {}, async request({ method, params }) {
      if (method === "eth_requestAccounts" || method === "eth_accounts") return [addr];
      if (method === "wallet_requestPermissions") return [{ parentCapability: "eth_accounts" }];
      if (method.startsWith("wallet_")) { if (method === "wallet_getCapabilities" || method === "wallet_sendCalls") throw Object.assign(new Error("unsupported"), { code: 4200 }); return null; }
      if (/send|sign/i.test(method)) window.__sent.push(method);
      const r = await (await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json();
      if (r.error) throw Object.assign(new Error(r.error.message), r.error);
      return r.result;
    } };
  }, { addr, RPC });
  if (BUSY) await ctx.route(RPC + "/**", (r) => {
    const refuse = /^eth_(call|getBlock|blockNumber|getTransactionReceipt)/.test(r.request().postDataJSON()?.method ?? "") && Math.random() < BUSY;
    return refuse ? r.fulfill({ status: 429, headers: { "access-control-allow-origin": "*" }, body: "busy" }) : r.continue();
  });
  const p = await ctx.newPage();
  p.on("console", (m) => m.type() === "error" && !(BUSY && /429/.test(m.text())) && errs.push(`${name}: ${m.text().slice(0, 300)}`));
  p.on("pageerror", (e) => errs.push(`${name} PAGEERR: ${e.message.slice(0, 300)}`));
  p.setDefaultTimeout(BUSY ? 30000 : 12000);
  p.who = name;
  return p;
}
const btn = (p, re) => p.getByRole("button", { name: re }).first();
// A wallet that already has test money skips straight to joining.
const money = async (p) => { await btn(p, /Get free test money|Join with|Step 1 of 2/).waitFor(); const g = btn(p, /Get free test money/); if (await g.count()) await g.click(); };
const connect = async (p) => { await p.getByRole("button", { name: /connect wallet/i }).last().click(); };
const shot = async (p, n) => { await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" })); const o = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) console.log(`OVERFLOW ${n} ${o}px`); return p.screenshot({ path: `${OUT}/${n}.png`, fullPage: true }); };
const step = (s) => console.log("ok  " + s);

// A circle on the live v1.1 and v1 factories (forked): approve, then join, no exit.
async function oldCircles() {
  const legacy = process.env.NEXT_PUBLIC_LEGACY_FACTORIES.split(",");
  for (const [k, f] of legacy.entries()) {
    const a = accts[5 + k * 2], b = accts[6 + k * 2];
    const sig = k === 0 ? '"createCircle(address,uint256,uint256,uint256,address[],bool)"' : '"createCircle(address,uint256,uint256,uint256,address[])"';
    execSync(`cast send --unlocked --from ${a} --rpc-url ${RPC} ${f} ${sig} ${process.env.OLD_MKRW} 100000000000000000000000 60 50000000000000000000000 "[${a},${b}]" ${k === 0 ? "false" : ""}`);
    const p = await person("old" + k, a);
    await p.goto(APP + "/dashboard"); await connect(p);
    await p.locator(".todo a.btn", { hasText: "See the order and join" }).click(); await p.waitForURL(/#circle=0x/);
    await p.getByText("made with an older version").waitFor();
    await money(p); await btn(p, /Step 1 of 2/).click(); await btn(p, /Join with/).click();
    await p.getByText("1 of 2 joined").waitFor();
    if (await p.getByRole("button", { name: /Leave/ }).count()) throw new Error("old circle offers leave");
    if (k === 0) await shot(p, "10-old");
    step(`old factory ${k === 0 ? "v1.1" : "v1"}: approve then join works, warning shown, no leave button`);
  }
}
const PART = process.env.PART;
const old = PART === "path" ? 0 : oldCircles().catch((e) => console.log("FAIL old " + e.message.slice(0, 600)));
if (PART !== "old") try {
  // organizer makes the invite
  const o = await person("org", org);
  await o.goto(APP + "/dashboard"); await connect(o);
  await o.getByText("Your table is empty").waitFor(); await o.locator(".todo a", { hasText: "Start a circle" }).click();
  await o.getByPlaceholder(/Friday/).fill("Friday lunch club");
  await btn(o, /One seat fewer/).click(); await btn(o, /One seat more/).click();
  if ((await o.locator(".make .seat").count()) !== 3) throw new Error("the table does not show 3 seats");
  await btn(o, /^Next$/).click(); await btn(o, /^Other$/).click(); await o.locator("#mins").fill("0.2");
  await shot(o, "01-create"); await btn(o, /^Next$/).click();
  await o.getByText("3 people, each pays 100,000 mKRW per round").waitFor();
  await btn(o, /Make the invite link/).click();
  await o.waitForURL(/\/join#/); await o.getByText("Send the link").waitFor();
  const url = o.url(); step("organizer made an invite");

  // a friend opens the link in a phone browser that has no wallet
  const bare = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, permissions: ["clipboard-read", "clipboard-write"], locale: "en-US" });
  const w = await bare.newPage(); w.setDefaultTimeout(12000);
  await w.goto(url); await w.getByText("Connect a wallet to ask").waitFor(); await connect(w);
  await w.getByText("This browser has no wallet").waitFor();
  await btn(w, /Copy link/).click(); await btn(w, /Copied/).waitFor();
  if ((await w.evaluate(() => navigator.clipboard.readText())) !== url) throw new Error("copied link is not the invite");
  const app = await w.locator(".no-wallet a.btn").getAttribute("href");
  if (/#|%23|[?&]|k=/.test(app) || app.includes(new URLSearchParams(url.split("#")[1]).get("k"))) throw new Error("the wallet app link carries the invite key: " + app);
  await shot(w, "02-no-wallet");
  // the wallet app opens the site without the key, and the friend pastes the link
  await w.goto(APP + new URL(app).pathname.replace(/^\/dapp\/[^/]+/, "")); await w.getByText("Paste your invite link").waitFor();
  await w.locator("#paste").fill("https://example.com/nothing"); await btn(w, /Open the invite/).click(); await w.getByText("This invite link").first().waitFor();
  await shot(w, "02-paste");
  await w.locator("#paste").fill(url); await btn(w, /Open the invite/).click(); await w.getByText("Connect a wallet to ask").waitFor();
  await bare.close(); step("no wallet: message shown, link copied, key kept out of the wallet app link, pasting works");

  // friends + a stranger with the leaked link
  const m = await person("minji", minji), j = await person("jun", jun), s = await person("stranger", stranger);
  await Promise.all([[m, "Minji"], [j, "Jun"], [s, "Minji"]].map(async ([p, nick]) => {
    await p.goto(url); await p.getByText("Connect a wallet to ask").waitFor();
    if (nick === "Jun") await shot(p, "02-invite-no-wallet");
    await connect(p); await p.locator("#nick").fill(nick);
    await btn(p, /^Ask for a seat/).click(); await p.getByText("You asked for a seat").waitFor();
  }));
  await shot(m, "03-asked"); step("three wallets asked, one is a stranger using a friend's nickname");

  await o.getByText("Jun").waitFor();
  const code = (a) => `${a.slice(-8, -4)} ${a.slice(-4)}`.toUpperCase();
  for (const a of [minji, jun]) await o.locator("li", { hasText: code(a) }).getByRole("button", { name: "Give seat" }).click();
  await o.locator("ol li", { hasText: code(minji) }).getByRole("button", { name: "Move up" }).click();
  await shot(o, "04-order");
  await btn(o, /Lock this order/).click();
  await o.getByText("full pot").waitFor(); step("order locked: Minji, organizer, Jun");

  await s.getByText(/your wallet is not in it/).waitFor(); await shot(s, "05-stranger");
  if (await s.getByRole("button", { name: /Join with/ }).count()) throw new Error("stranger can join");
  step("stranger sees no join button");

  const others = Promise.all([o, j].map(async (p) => { await money(p); await btn(p, /Join with/).click(); await btn(p, /Leave/).waitFor(); }));
  await money(m); await btn(m, /Join with/).waitFor(); await shot(m, "06-join");
  const mid = await m.evaluate(() => window.__sent.length);
  await btn(m, /Join with/).click(); await btn(m, /Leave, get my bond back/).waitFor();
  console.log("    join used:", (await m.evaluate((n) => window.__sent.slice(n), mid)).join(" + ")); step("Minji joined");
  await btn(m, /Leave, get my bond back/).click(); await btn(m, /Join with/).waitFor(); step("Minji left with the bond");
  await btn(m, /Join with/).click(); await btn(m, /Leave/).waitFor(); step("Minji rejoined");
  await others; await shot(m, "07-joined");
  await btn(j, /^Start circle$/).click(); step("everyone joined, Jun started it");

  // Minji leaves the invite page: her home screen has the circle's name, her friends' names and one thing to do.
  await m.getByText("Round 1 of 3").waitFor(); await m.goto(APP + "/dashboard");
  await m.locator(".todo h1", { hasText: "Pay 100,000 for this round" }).waitFor(); await m.locator(".todo", { hasText: "Friday lunch club" }).waitFor();
  await shot(m, "08-home"); await m.locator(".todo a.btn").click(); await m.waitForURL(/#circle=0x/);
  await m.reload(); await m.locator(".seat-name", { hasText: "Jun" }).waitFor(); await m.locator(".seat-name", { hasText: "Organizer" }).waitFor();
  await m.goBack(); await m.locator(".todo h1").waitFor(); await m.goForward(); await btn(m, /^Pay /).waitFor();
  step("home says what to pay, the circle link survives reload, back and forward, nicknames are there");
  const lost = await m.context().newPage(); lost.setDefaultTimeout(12000); await lost.goto(APP + "/dashboard#circle=" + org); await lost.getByText("This circle was not found").waitFor(); await lost.close();
  step("a link to an address that is not our circle is refused");

  for (let r = 1; r <= 3; r++) {
    await Promise.all([o, m, j].map(async (p) => {
      await p.getByText(`Round ${r} of 3`).waitFor();
      if (r === 2 && (p === j || p === m)) return; // Jun misses round 2, Minji already paid it
      await btn(p, /^Pay /).click(); await p.locator(".did", { hasText: "Paid this round" }).waitFor();
    }));
    if (r === 1) await shot(m, "08-paid");
    await rpc("evm_increaseTime", [30]); await rpc("evm_mine");
    const c = btn(o, /Close the round and pay out/); await c.waitFor({ timeout: 40000 });
    if (r === 2) {
      await j.getByText("You have not paid yet").waitFor(); await btn(j, /Close without paying/).click(); await j.getByText(/You have not paid this round. If you close it now, 50,000 mKRW is taken/).waitFor(); await shot(j, "08-late"); await btn(j, /Go back/).click();
      const n = await o.evaluate(() => window.__sent.length);
      await c.click(); await o.getByText(/Not paid yet: Jun. If you close now/).waitFor(); await shot(o, "08-warning");
      if ((await o.evaluate(() => window.__sent.length)) !== n) throw new Error("closed without asking first");
      await btn(o, /Wait for them/).click(); await c.click(); await btn(o, /Close anyway/).click();
      step("closing while Jun has not paid asks first, and names Jun");
    } else await c.click();
    await m.locator(".paid-out", { hasText: ["The last pot was yours. It went to your wallet. Next is Organizer.", "The last pot went to Organizer. Next is Jun.", "The last pot went to Jun."][r - 1] }).waitFor();
    if (r === 1) {
      await shot(m, "08-payout"); await m.reload(); await m.locator(".paid-out", { hasText: "The last pot was yours." }).waitFor();
      await btn(m, /^Pay /).click(); await m.locator(".did", { hasText: "Paid this round" }).waitFor(); await m.locator("a.back").click();
      await m.locator(".cc-calm, .todo h1", { hasText: "Nothing to do" }).first().waitFor({ timeout: BUSY ? 30000 : 4000 }); await m.goBack(); step("the payout message survives a reload, and home knows at once that Minji paid");
    }
    step(`round ${r} closed`);
  }
  for (const p of [o, m]) { await btn(p, /Withdraw bond/).click(); await p.getByText("Bond claimed").waitFor(); }
  await shot(j, "09-finished"); step("bonds withdrawn");
  await m.goto(APP + "/dashboard"); await m.locator(".fold summary", { hasText: "Finished" }).click(); await m.locator(".cc", { hasText: "Friday lunch club" }).waitFor(); step("the finished circle moved to its own section");
  console.log("CIRCLE_URL " + url);
} catch (e) {
  console.log("FAIL " + e.message.slice(0, 900));
  for (const c of browser.contexts()) for (const p of c.pages()) { await p.screenshot({ path: `${OUT}/fail-${p.who}.png`, fullPage: true }); }
}
await old;
console.log("console errors:", [...new Set(errs)].slice(0, 12));
await browser.close();
