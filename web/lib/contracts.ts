import CircleAbi from "./abi/Circle.json";
import CircleFactoryAbi from "./abi/CircleFactory.json";
import ReputationRegistryAbi from "./abi/ReputationRegistry.json";
import MockKRWAbi from "./abi/MockKRW.json";
import type { Address } from "viem";

// Filled in after `forge script Deploy`. Override via NEXT_PUBLIC_* env vars.
export const addresses = {
  factory: (process.env.NEXT_PUBLIC_FACTORY ?? "0x0000000000000000000000000000000000000000") as Address,
  reputation: (process.env.NEXT_PUBLIC_REPUTATION ?? "0x0000000000000000000000000000000000000000") as Address,
  mkrw: (process.env.NEXT_PUBLIC_MKRW ?? "0x0000000000000000000000000000000000000000") as Address,
};

// Every factory whose circles the app shows: the current one first, then older ones
// (NEXT_PUBLIC_LEGACY_FACTORIES, comma separated). Old circles keep working because each
// one is read for what it supports instead of being assumed to match the current version.
export const factories: Address[] = [
  addresses.factory,
  ...((process.env.NEXT_PUBLIC_LEGACY_FACTORIES ?? "")
    .split(",")
    .map((a) => a.trim())
    .filter(Boolean) as Address[]),
];

// Wallets we run ourselves. Any circle with one of them is labelled a team demo, so nobody
// mistakes it for outside use.
const team = new Set((process.env.NEXT_PUBLIC_TEAM_WALLETS ?? "").toLowerCase().split(",").map((a) => a.trim()).filter(Boolean));
export const isTeamCircle = (members: Address[]) => members.some((m) => team.has(m.toLowerCase()));

// True until `NEXT_PUBLIC_FACTORY` is set; the UI degrades to a "not wired yet"
// notice instead of firing reads at the zero address.
export const NOT_DEPLOYED =
  addresses.factory === "0x0000000000000000000000000000000000000000";

export const abis = {
  circle: CircleAbi,
  factory: CircleFactoryAbi,
  reputation: ReputationRegistryAbi,
  mkrw: MockKRWAbi,
} as const;
