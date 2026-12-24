// Round 3 of a circle the team ran with its own wallets on GIWA Sepolia (v1 factory), read
// from chain on 2026-12-08. A demo, never to be shown as outside use.
import type { Address, Hex } from "viem";

const close: Hex = "0x559996c9abbe38ff7fb96cf98a20abafde36aeb79eaf86fb9e978e7371789e9c";
export const PROOF = {
  circle: "0x23b3B64C57E721D1f21Dcb429e7d709A9732A108" as Address,
  fullPot: 300_000,
  paidIn: 100_000,
  fromBonds: 100_000,
  payout: 200_000,
  events: [
    { kind: "paid", who: "0x66bDA93e75755217229a70C5475644D73D00A1b1", amount: 100_000, tx: "0x9eea71e3b4bc4d36053d6e1e15c9c7ea8c8578cd4a77504b2a245d32043852ca" },
    { kind: "missed", who: "0xA273683BE2B645a174164C01c71f2d035c39E7EC", amount: 50_000, tx: close },
    { kind: "missed", who: "0x66A32993c04E7b151C2036F9948CcBAC5F0C9Ba5", amount: 50_000, tx: close },
    { kind: "payout", who: "0x66bDA93e75755217229a70C5475644D73D00A1b1", amount: 200_000, tx: close },
  ],
} as const;
