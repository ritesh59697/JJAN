import { defineChain } from "viem";

// GIWA Sepolia testnet (OP Stack). Verified from docs.giwa.io.
// The Flashblocks RPC (~200ms preconfirmations) makes the payout feel instant in
// the demo — set NEXT_PUBLIC_GIWA_RPC_URL to it to show that off.
export const giwaTestnet = defineChain({
  id: Number(process.env.NEXT_PUBLIC_GIWA_CHAIN_ID ?? 91342),
  name: "GIWA Sepolia",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: {
    default: {
      http: [process.env.NEXT_PUBLIC_GIWA_RPC_URL ?? "https://sepolia-rpc.giwa.io/"],
    },
  },
  blockExplorers: {
    default: {
      name: "GIWA Explorer",
      url: process.env.NEXT_PUBLIC_GIWA_EXPLORER_URL ?? "https://sepolia-explorer.giwa.io",
    },
  },
  // Multicall3: lets a page read everything it shows in one request.
  contracts: {
    multicall3: {
      address: (process.env.NEXT_PUBLIC_MULTICALL3 ?? "0xcA11bde05977b3631167028862bE2a173976CA11") as `0x${string}`,
    },
  },
  testnet: true,
});
