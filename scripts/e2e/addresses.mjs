// Local only, same setup as e2e.mjs. Creates a circle by typing wallet addresses, then checks that
// the app opens it by its own link and that the name typed in step one stays with it.
import { createRequire } from "module";
const { chromium } = createRequire(process.env.PLAYWRIGHT_FROM + "/")("playwright-core");
const RPC = "http://127.0.0.1:8546", APP = "http://localhost:3006";
const rpc = async (method, params = []) => {
  const r = await (await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json();
  if (r.error) throw new Error(r.error.message); return r.result;
};
const accts = await rpc("eth_accounts"), me = accts[9], friend = accts[8];
const b = await chromium.launch({ executablePath: process.env.CHROME });
const c = await b.newContext({ viewport: { width: 390, height: 844 }, locale: "en-US" });
await c.addInitScript(({ me, RPC }) => { window.ethereum = { on() {}, removeListener() {}, async request({ method, params }) {
  if (/ccounts$/.test(method)) return [me];
  if (method === "wallet_requestPermissions") return [{ parentCapability: "eth_accounts" }];
  if (method.startsWith("wallet_")) throw Object.assign(new Error("unsupported"), { code: 4200 });
  const r = await (await fetch(RPC, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) })).json();
  if (r.error) throw Object.assign(new Error(r.error.message), r.error); return r.result;
} }; }, { me, RPC });
const p = await c.newPage(); p.setDefaultTimeout(20000); const errs = []; p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => m.type() === "error" && errs.push(m.text().slice(0, 200)));
const btn = (re) => p.getByRole("button", { name: re }).first();
try {
  await p.goto(APP + "/dashboard#new"); await p.getByRole("button", { name: /connect wallet/i }).last().click();
  await p.getByPlaceholder(/Friday/).fill("Sunday hikers"); await btn(/Type wallet addresses/).click(); await btn(/Add my wallet/).click();
  await btn(/^Next$/).click(); await p.getByText("Add at least 2 member addresses").waitFor();
  await p.getByPlaceholder(/Member 2/).fill(friend.toLowerCase());
  await btn(/^Next$/).click(); await btn(/^Next$/).click(); await btn(/^Create circle$/).click();
  await p.waitForURL(/#circle=0x/); await p.getByRole("heading", { name: "Sunday hikers" }).waitFor(); await p.getByText("Take your seat").waitFor();
  await p.reload(); await p.getByRole("heading", { name: "Sunday hikers" }).waitFor();
  console.log("PASS addresses, errors:", errs);
} catch (e) { console.log("FAIL addresses " + e.message.slice(0, 400), errs); await p.screenshot({ path: process.env.OUT + "/fail-addresses.png" }); }
await b.close();
