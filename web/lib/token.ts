"use client";

import { formatUnits, parseUnits, type Address } from "viem";
import { useReadContracts } from "wagmi";
import { abis } from "./contracts";

/** Reads what the token itself says: decimals, symbol, and whether it takes signed
 *  approvals (EIP-2612). The mKRW used by circles before 1.2 does not. */
export function useToken(token?: Address) {
  const base = { address: token, abi: abis.mkrw as any } as const;
  const { data, isLoading } = useReadContracts({
    contracts: [
      { ...base, functionName: "decimals" },
      { ...base, functionName: "symbol" },
      { ...base, functionName: "eip712Domain" },
    ],
    query: { enabled: !!token, staleTime: Infinity },
  });
  const decimals = data?.[0]?.result as number | undefined;
  const symbol = (data?.[1]?.result as string | undefined) ?? "";
  const d = data?.[2]?.result as readonly unknown[] | undefined;
  return {
    isLoading,
    decimals,
    symbol,
    permitDomain: d
      ? { name: d[1] as string, version: d[2] as string, chainId: Number(d[3] as bigint), verifyingContract: d[4] as Address }
      : null,
    fmt: (v?: bigint | null) =>
      v === undefined || v === null || decimals === undefined ? "…" : Number(formatUnits(v, decimals)).toLocaleString("en-US"),
    parse: (v: string) => parseUnits(v || "0", decimals ?? 0),
  };
}

export const permitTypes = {
  Permit: [
    { name: "owner", type: "address" },
    { name: "spender", type: "address" },
    { name: "value", type: "uint256" },
    { name: "nonce", type: "uint256" },
    { name: "deadline", type: "uint256" },
  ],
} as const;
