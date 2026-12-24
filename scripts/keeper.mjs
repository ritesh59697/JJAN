#!/usr/bin/env node
// Closes rounds when their time is up, so nobody has to remember to press the button.
//
// It has no special power. closeRound() is open to anyone and can only pay the friend whose
// turn it is, so the worst a broken or stolen keeper can do is waste its own gas money.
// If it stops, any member can still close the round in the app.
//
//   node scripts/keeper.mjs           watch and report, send nothing
//   node scripts/keeper.mjs --yes     close rounds that are due
//   add --once to check one time and exit (for a scheduled job)
//
// Env:
//   KEEPER_RPC_URL       chain to use
//   KEEPER_FACTORIES     comma separated circle factories
//   KEEPER_TOKENS        comma separated tokens it will touch. Anyone can make a circle with
//                        a hostile token that burns gas, so others are skipped.
//   KEEPER_PRIVATE_KEY   only with --yes. A wallet used for nothing else, with a little gas.
//   KEEPER_POLL_MS       default 5000
//   KEEPER_MAX_GAS       default 3000000, skips a circle whose close would cost more
import { createRequire } from "module";
const require = createRequire(new URL("../web/package.json", import.meta.url));
const { createPublicClient, createWalletClient, http, parseAbi, formatEther, defineChain } = require("viem");
const { privateKeyToAccount } = require("viem/accounts");

const need = (k) => process.env[k] || (console.error(`${k} is not set`), process.exit(1));
const list = (k) => need(k).split(",").map((s) => s.trim()).filter(Boolean);
const SEND = process.argv.includes("--yes"), ONCE = process.argv.includes("--once");
const rpc = need("KEEPER_RPC_URL"), factories = list("KEEPER_FACTORIES");
const tokens = new Set(list("KEEPER_TOKENS").map((t) => t.toLowerCase()));
const poll = Number(process.env.KEEPER_POLL_MS ?? 5000), maxGas = BigInt(process.env.KEEPER_MAX_GAS ?? 3_000_000);

const abi = parseAbi([
  "function allCircles() view returns (address[])",
  "function token() view returns (address)", "function started() view returns (bool)", "function finished() view returns (bool)",
  "function currentRound() view returns (uint256)", "function roundStart() view returns (uint256)", "function roundDuration() view returns (uint256)",
  "function closeRound()",
]);
const pub = createPublicClient({ transport: http(rpc), pollingInterval: Math.min(poll, 1000) });
const id = await pub.getChainId();
const chain = defineChain({ id, name: `chain ${id}`, nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 }, rpcUrls: { default: { http: [rpc] } } });
const account = SEND ? privateKeyToAccount(need("KEEPER_PRIVATE_KEY")) : undefined;
const wallet = account && createWalletClient({ account, chain, transport: http(rpc) });
const log = (...a) => console.log(new Date().toISOString(), ...a);
const get = (address, functionName) => pub.readContract({ address, abi, functionName });
const ignore = new Set(); // finished, or a token we don't touch

async function check(circle, now) {
  if (ignore.has(circle)) return;
  const [token, started, finished] = await Promise.all([get(circle, "token"), get(circle, "started"), get(circle, "finished")]);
  if (finished || !tokens.has(token.toLowerCase())) return void ignore.add(circle);
  if (!started) return;
  const [round, from, length] = await Promise.all([get(circle, "currentRound"), get(circle, "roundStart"), get(circle, "roundDuration")]);
  if (now < from + length) return;
  const name = `${circle} round ${round + 1n}`;
  if (!SEND) return log("due", name);
  const call = { address: circle, abi, functionName: "closeRound", account };
  const gas = await pub.estimateContractGas(call); // throws if someone else just closed it
  if (gas > maxGas) return log("skipped, too much gas", name, gas);
  const hash = await wallet.writeContract({ ...call, gas: (gas * 12n) / 10n });
  const receipt = await pub.waitForTransactionReceipt({ hash });
  log(receipt.status === "success" ? "closed" : "failed", name, hash);
}

async function sweep() {
  const [{ timestamp }, ...groups] = await Promise.all([pub.getBlock(), ...factories.map((f) => get(f, "allCircles"))]);
  // One at a time keeps nonces simple. One bad circle must not stop the rest.
  for (const c of groups.flat()) await check(c, timestamp).catch((e) => log("skipped", c, e.shortMessage ?? e.message));
}

log(`chain ${id}, ${SEND ? `closing as ${account.address} with ${formatEther(await pub.getBalance(account))} ETH` : "watching only"}`);
do {
  await sweep().catch((e) => log("could not read the chain", e.shortMessage ?? e.message));
  if (!ONCE) await new Promise((r) => setTimeout(r, poll));
} while (!ONCE);
