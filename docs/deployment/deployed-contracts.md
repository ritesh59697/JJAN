# Deployed contracts

All contracts are **live and source-verified** on GIWA Sepolia (chain `91342`).
Click any address to read the verified source on the explorer.

## Addresses (v1.2, current)

Deployed 2026-12-24. The live app creates new circles here.

| Contract | Address |
| --- | --- |
| **CircleFactory** | [`0x316c540843E9631C1D54E4B00487B158cF7CaDde`](https://sepolia-explorer.giwa.io/address/0x316c540843E9631C1D54E4B00487B158cF7CaDde) |
| **ReputationRegistry** | [`0x847692d660DDeB5eF840DC6C54DF1438c23fb017`](https://sepolia-explorer.giwa.io/address/0x847692d660DDeB5eF840DC6C54DF1438c23fb017) |
| **MockKRW (mKRW)** | [`0xAB31E406f17E5748A178fFB39756A8fCC0b0193b`](https://sepolia-explorer.giwa.io/address/0xAB31E406f17E5748A178fFB39756A8fCC0b0193b) |
| **Circle (implementation)** | [`0xC7ccCE212727d1F6e09Ac9EB4394e30a6c76d101`](https://sepolia-explorer.giwa.io/address/0xC7ccCE212727d1F6e09Ac9EB4394e30a6c76d101) |

Deployer: `0xA273683BE2B645a174164C01c71f2d035c39E7EC`

The factory reads Verified Addresses from GIWA Dojang's `DojangScroll`
[`0xd5077b67dcb56caC8b270C7788FC3E6ee03F17B9`](https://sepolia-explorer.giwa.io/address/0xd5077b67dcb56caC8b270C7788FC3E6ee03F17B9).

{% hint style="info" %}
**Payment scores start fresh in version 1.2.** It has its own registry, so every wallet
begins at zero there. Scores from versions 1 and 1.1 are not copied. They stay on the
older registries below, where anyone can read them. The test won is a new token too, so
balances start at zero and can be refilled for free.
{% endhint %}

## Earlier versions, still working

These contracts stay live and verified, and circles made with them still open in the app.

### v1.1 (2026-11-21)

Added circles for verified members only.

| Contract | Address |
| --- | --- |
| **CircleFactory** | [`0xdA23dDaf30d5945B3C4850EAF800d65F44048b80`](https://sepolia-explorer.giwa.io/address/0xdA23dDaf30d5945B3C4850EAF800d65F44048b80) |
| **ReputationRegistry** | [`0x06E2a99C9A18f7a1f19Cb8312533b8feCb7Ab93a`](https://sepolia-explorer.giwa.io/address/0x06E2a99C9A18f7a1f19Cb8312533b8feCb7Ab93a) |
| **MockKRW (mKRW)**, shared with v1 | [`0x6F82D1b448C3e742e2Da3455611c268C6D72f53B`](https://sepolia-explorer.giwa.io/address/0x6F82D1b448C3e742e2Da3455611c268C6D72f53B) |
| **Circle (implementation)** | [`0x35a93A81E5e6f22c208f315E33B4a51859b74c5C`](https://sepolia-explorer.giwa.io/address/0x35a93A81E5e6f22c208f315E33B4a51859b74c5C) |

### v1 (2026-07-24)

| Contract | Address |
| --- | --- |
| **CircleFactory** | [`0x7f01efFDbEe10d31f300E2b3Fed000C061940551`](https://sepolia-explorer.giwa.io/address/0x7f01efFDbEe10d31f300E2b3Fed000C061940551) |
| **ReputationRegistry** | [`0x0cd53f090471d4aD3f14bEFaC1F60D7F3F076204`](https://sepolia-explorer.giwa.io/address/0x0cd53f090471d4aD3f14bEFaC1F60D7F3F076204) |
| **Circle (implementation)** | [`0xf2b12af647ecf2341960e901e4ee8ba55639377b`](https://sepolia-explorer.giwa.io/address/0xf2b12af647ecf2341960e901e4ee8ba55639377b) |

## Live demo circles

Four circles you can inspect on the explorer. We ran all of them with our own test
wallets. They show how the contracts behave and are not user activity. The app labels
them "Team demo".

### Circle with three members (v1.2)

[`0x5BAF83a176FBadD960b5BeFdc1bD9a640c1fc143`](https://sepolia-explorer.giwa.io/address/0x5BAF83a176FBadD960b5BeFdc1bD9a640c1fc143)

| | |
| --- | --- |
| Terms | 100,000 mKRW per round · 50,000 mKRW bond · 60s rounds · 3 rounds |
| Status | Finished and fully settled: three payouts of 300,000 mKRW, three bonds withdrawn, token balance `0` |
| Safe exit | Before the start one member left, got the full bond back, and joined again |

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
cast call 0x316c540843E9631C1D54E4B00487B158cF7CaDde \
  "circleCount()(uint256)" --rpc-url https://sepolia-rpc.giwa.io/

# the stablecoin symbol
cast call 0xAB31E406f17E5748A178fFB39756A8fCC0b0193b \
  "symbol()(string)" --rpc-url https://sepolia-rpc.giwa.io/
```

## Getting test tokens

`MockKRW` has an open faucet so anyone can try the app:

```bash
# mint yourself 1,000,000 mKRW (18 decimals)
cast send 0xAB31E406f17E5748A178fFB39756A8fCC0b0193b \
  "faucet(uint256)" 1000000000000000000000000 \
  --rpc-url https://sepolia-rpc.giwa.io/ --private-key <YOUR_TESTNET_KEY>
```
