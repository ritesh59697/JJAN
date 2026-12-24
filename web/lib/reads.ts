"use client";

import { useQuery } from "@tanstack/react-query";
import { usePublicClient } from "wagmi";
import { hashFn } from "wagmi/query";
import type { BaseError } from "viem";
import { giwaTestnet } from "./chain";

type Read = { address?: `0x${string}`; abi: any; functionName: string; args?: readonly unknown[] };
type Answer = { status: "success"; result: unknown; error?: undefined } | { status: "failure"; result?: undefined; error: Error };

// The server never answered (busy, offline, too many requests), as opposed to the
// contract saying no.
const UNANSWERED = ["HttpRequestError", "TimeoutError", "RpcRequestError"];
const unanswered = (a: Answer) =>
  a.status === "failure" && !!(a.error as BaseError).walk?.((e) => UNANSWERED.includes((e as Error)?.name));

/** Many contract reads in one request. A read the contract refuses comes back as a
 *  failure, which is how older circles are recognised. A read the server never answered
 *  is retried, and the last good values stay on screen meanwhile. */
export function useReads({ contracts, query }: {
  contracts: readonly Read[];
  query?: { enabled?: boolean; refetchInterval?: number; staleTime?: number };
}) {
  const client = usePublicClient({ chainId: giwaTestnet.id });
  return useQuery({
    ...query,
    queryKey: ["reads", contracts.map((c) => [c.address, c.functionName, c.args])],
    queryKeyHashFn: hashFn,
    queryFn: async () => {
      const answers = (await client!.multicall({ contracts: contracts as any, allowFailure: true })) as Answer[];
      const missing = answers.find(unanswered);
      if (missing) throw missing.error;
      return answers;
    },
  });
}
