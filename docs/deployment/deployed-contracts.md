# Deployed contracts

All contracts are **live and source-verified** on GIWA Sepolia (chain `91342`).
Click any address to read the verified source on the explorer.

## Addresses (v1.1, current)

| Contract | Address |
| --- | --- |
| **CircleFactory** | [`0xdA23dDaf30d5945B3C4850EAF800d65F44048b80`](https://sepolia-explorer.giwa.io/address/0xdA23dDaf30d5945B3C4850EAF800d65F44048b80) |
| **ReputationRegistry** | [`0x06E2a99C9A18f7a1f19Cb8312533b8feCb7Ab93a`](https://sepolia-explorer.giwa.io/address/0x06E2a99C9A18f7a1f19Cb8312533b8feCb7Ab93a) |
| **MockKRW (mKRW)** | [`0x6F82D1b448C3e742e2Da3455611c268C6D72f53B`](https://sepolia-explorer.giwa.io/address/0x6F82D1b448C3e742e2Da3455611c268C6D72f53B) |
| **Circle (implementation)** | [`0x35a93A81E5e6f22c208f315E33B4a51859b74c5C`](https://sepolia-explorer.giwa.io/address/0x35a93A81E5e6f22c208f315E33B4a51859b74c5C) |

Deployer: `0xA273683BE2B645a174164C01c71f2d035c39E7EC`

The v1 deployment (2026-07-24) is still live and verified. It holds the demo circles
below: CircleFactory [`0x7f01efFDbEe10d31f300E2b3Fed000C061940551`](https://sepolia-explorer.giwa.io/address/0x7f01efFDbEe10d31f300E2b3Fed000C061940551),
ReputationRegistry [`0x0cd53f090471d4aD3f14bEFaC1F60D7F3F076204`](https://sepolia-explorer.giwa.io/address/0x0cd53f090471d4aD3f14bEFaC1F60D7F3F076204),
Circle implementation [`0xf2b12af647ecf2341960e901e4ee8ba55639377b`](https://sepolia-explorer.giwa.io/address/0xf2b12af647ecf2341960e901e4ee8ba55639377b).
v1.1 (2026-11-21) adds verified-members-only circles via GIWA Dojang and reuses the
same mKRW. Its factory reads Verified Addresses from Dojang's `DojangScroll`
[`0xd5077b67dcb56caC8b270C7788FC3E6ee03F17B9`](https://sepolia-explorer.giwa.io/address/0xd5077b67dcb56caC8b270C7788FC3E6ee03F17B9).

## Live demo circles

Three circles you can inspect directly on the explorer — one active v1.1 Dojang-verified circle and two completed v1 circles.

### Verified three-member circle (v1.1, GIWA Dojang)

[`0x6E58025fA5848644315E9c7433B929FF969A5236`](https://sepolia-explorer.giwa.io/address/0x6E58025fA5848644315E9c7433B929FF969A5236)

| | |
| --- | --- |
| Terms | 100,000 mKRW per round · 50,000 mKRW bond · 3 rounds · Verified members only (GIWA Dojang) |
| Status | Active — 3 Dojang-verified demo members joined, Round 1 fully funded (300,000 mKRW pot) |

### Three-member circle (v1)

[`0x23b3B64C57E721D1f21Dcb429e7d709A9732A108`](https://sepolia-explorer.giwa.io/address/0x23b3B64C57E721D1f21Dcb429e7d709A9732A108)

| | |
| --- | --- |
| Terms | 100,000 mKRW per round · 50,000 mKRW bond · 60s rounds · 3 rounds |
| Status | Finished — all three rounds closed, each member received the pot exactly once |
| Round 1 | 300,000 mKRW paid to `0xA273…E7EC` ([tx](https://sepolia-explorer.giwa.io/tx/0xbaa35cd44cae0c4a7680457168170787a3fb6677b8fcbcfb94ac85cefad04caf)) |
| Balance today | 50,000 mKRW — one member's bond, not yet withdrawn. `obligations()` returns exactly this figure, so the solvency invariant is observably true on-chain, not just in tests. |

### Two-member circle (the one in the demo video)

[`0x4a63320923cc0395bb9E3FC9b319C64854676724`](https://sepolia-explorer.giwa.io/address/0x4a63320923cc0395bb9E3FC9b319C64854676724)

| | |
| --- | --- |
| Terms | 100,000 mKRW per round · 50,000 mKRW bond · 60s rounds · 2 rounds |
| Status | Finished and fully settled — both payouts made, both bonds withdrawn, token balance `0` |

{% hint style="success" %}
Every address above shows a green **Verified** contract on the explorer — the exact
Solidity source is published and matches the deployed bytecode.
{% endhint %}

## Quick checks

Anyone can query the live contracts, for example with [Foundry's](https://getfoundry.sh) `cast`:

```bash
# how many circles exist
cast call 0xdA23dDaf30d5945B3C4850EAF800d65F44048b80 \
  "circleCount()(uint256)" --rpc-url https://sepolia-rpc.giwa.io/

# the stablecoin symbol
cast call 0x6F82D1b448C3e742e2Da3455611c268C6D72f53B \
  "symbol()(string)" --rpc-url https://sepolia-rpc.giwa.io/
```

## Getting test tokens

`MockKRW` has an open faucet so anyone can try the app:

```bash
# mint yourself 1,000,000 mKRW (18 decimals)
cast send 0x6F82D1b448C3e742e2Da3455611c268C6D72f53B \
  "faucet(uint256)" 1000000000000000000000000 \
  --rpc-url https://sepolia-rpc.giwa.io/ --private-key <YOUR_TESTNET_KEY>
```
