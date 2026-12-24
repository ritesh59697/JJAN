// "What's new" entries, newest first. The words live in i18n under news.items by id.
// NEXT_PUBLIC_V12_DATE is the day version 1.2 goes live. Until it is set, those entries say
// "Coming next", so the site never claims a release that has not happened.
import type { Address } from "viem";
import { addresses } from "./contracts";

const v12 = process.env.NEXT_PUBLIC_V12_DATE || null; // YYYY-MM-DD
export type NewsId = "exit" | "invite" | "signature" | "practice" | "verified" | "first";
export const NEWS: { id: NewsId; date: string | null; contract?: Address }[] = [
  { id: "exit", date: v12, contract: v12 ? addresses.factory : undefined },
  { id: "invite", date: v12, contract: v12 ? addresses.factory : undefined },
  { id: "signature", date: v12, contract: v12 ? addresses.mkrw : undefined },
  { id: "practice", date: v12 },
  { id: "verified", date: "2026-11-21", contract: "0xdA23dDaf30d5945B3C4850EAF800d65F44048b80" },
  { id: "first", date: "2026-07-24", contract: "0x7f01efFDbEe10d31f300E2b3Fed000C061940551" },
];
