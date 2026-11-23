"use client";

// GIWA Dojang "Verified Address" support for verified-members-only circles.
// The factory holds the DojangScroll address and the issuer (attester) whose
// verification counts, so nothing about Dojang is configured in the frontend
// except where users go to get verified.

import { parseAbi, isAddress, getAddress, zeroAddress, type Address, type Hex } from "viem";
import { useReadContracts } from "wagmi";
import { abis, addresses } from "./contracts";

export const dojangAbi = parseAbi([
  "function isVerified(address account, bytes32 attesterId) view returns (bool)",
]);

// The v1 factory's createCircle (no verifiedOnly flag). Used when the configured
// factory predates verified circles, so the app keeps working on either one.
export const legacyCreateAbi = parseAbi([
  "function createCircle(address token, uint256 contribution, uint256 roundDuration, uint256 bond, address[] payoutOrder) returns (address circle)",
]);

// Where a wallet gets a Verified Address. On testnet that's the GIWA Playground
// (TESTNET FAUCET issuer); on mainnet, verification goes through Upbit.
export const DOJANG_VERIFY_URL =
  process.env.NEXT_PUBLIC_DOJANG_VERIFY_URL ?? "https://sepolia-playground.giwa.io/";

export type DojangConfig = { verifier: Address; attesterId: Hex };

/** The factory's Dojang config, or null if it doesn't support verified circles. */
export function useFactoryDojang() {
  const factory = { address: addresses.factory, abi: abis.factory as any } as const;
  const { data, isLoading } = useReadContracts({
    contracts: [
      { ...factory, functionName: "verifier" },
      { ...factory, functionName: "attesterId" },
    ],
  });
  const verifier = data?.[0]?.result as Address | undefined;
  const attesterId = data?.[1]?.result as Hex | undefined;
  const config: DojangConfig | null =
    verifier && attesterId && verifier !== zeroAddress ? { verifier, attesterId } : null;
  return { config, isLoading };
}

/** Verification status per address (lower-cased key); undefined while loading. */
export function useVerifiedMap(accounts: string[], config: DojangConfig | null) {
  const valid = Array.from(
    new Set(accounts.map((a) => a.trim()).filter((a) => isAddress(a, { strict: false })).map((a) => getAddress(a)))
  );
  const { data } = useReadContracts({
    contracts: valid.map((a) => ({
      address: config?.verifier,
      abi: dojangAbi,
      functionName: "isVerified" as const,
      args: [a, config?.attesterId] as const,
    })),
    query: { enabled: !!config && valid.length > 0 },
  });
  const map: Record<string, boolean | undefined> = {};
  valid.forEach((a, i) => {
    const r = data?.[i];
    map[a.toLowerCase()] = r?.status === "success" ? (r.result as boolean) : undefined;
  });
  return map;
}
