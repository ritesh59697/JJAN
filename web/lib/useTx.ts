"use client";

import { useEffect, useRef, useState } from "react";
import { usePublicClient, useWriteContract } from "wagmi";
import type { TransactionReceipt } from "viem";

/** One action at a time: run it, wait for the receipt, then refresh. A reverted
 *  transaction is reported as an error, never as success. */
export function useTx(after?: () => void) {
  const { writeContractAsync } = useWriteContract();
  const client = usePublicClient();
  const [busy, setBusy] = useState(false);
  const [hash, setHash] = useState<`0x${string}`>();
  const [error, setError] = useState<string | null>(null);
  const done = useRef(after);
  useEffect(() => {
    done.current = after;
  });

  async function run(make: () => Promise<any>): Promise<TransactionReceipt | null> {
    setBusy(true);
    setError(null);
    try {
      const h = await writeContractAsync(await make());
      setHash(h);
      const receipt = await client!.waitForTransactionReceipt({ hash: h });
      if (receipt.status !== "success") throw new Error("The transaction failed on chain.");
      done.current?.();
      return receipt;
    } catch (e: any) {
      setError(e?.cause?.reason ?? e?.shortMessage ?? e?.message ?? "The transaction failed.");
      return null;
    } finally {
      setBusy(false);
    }
  }
  return { run, busy, hash, error, setError };
}
