# Jjan (짠) — Trustless On-Chain Savings Circle (Kye)

![Jjan Landing Page](web/public/landing_screenshot.png)

Korea's _kye_ (곗돈) — informal rotating savings clubs among friends and family — moves billions of won a year on nothing but social trust. However, organizers frequently run off with the pooled funds. 

**Jjan removes the trust.** A non-custodial smart contract escrows every member's contribution and pays the rotating recipient automatically each round. There is no admin key, owner role, or code path that can divert the pot, making the traditional "kye-rug" mathematically impossible.

Built on **GIWA** (Upbit/Dunamu's OP Stack L2) because a club of many small, recurring payments is only viable on a fast, near-free chain.

---

## Live Resources

* **Phase 4 Pitch Video:** https://youtu.be/rWstc8t16OM
* **MVP Demo Video (with live payout):** https://youtu.be/Ifl9NLPp6L8
* **GitBook Product Documentation:** https://ritesh5969.gitbook.io/jjan-docs/
* **Live MVP Application:** https://jjan-gamma.vercel.app/

---

## Deployed Contracts (GIWA Sepolia testnet, v1.1)

All contracts are verified on the block explorer:

| Contract | Address |
|---|---|
| **CircleFactory** | [`0xdA23dDaf30d5945B3C4850EAF800d65F44048b80`](https://sepolia-explorer.giwa.io/address/0xdA23dDaf30d5945B3C4850EAF800d65F44048b80) |
| **ReputationRegistry** | [`0x06E2a99C9A18f7a1f19Cb8312533b8feCb7Ab93a`](https://sepolia-explorer.giwa.io/address/0x06E2a99C9A18f7a1f19Cb8312533b8feCb7Ab93a) |
| **MockKRW (mKRW)** | [`0x6F82D1b448C3e742e2Da3455611c268C6D72f53B`](https://sepolia-explorer.giwa.io/address/0x6F82D1b448C3e742e2Da3455611c268C6D72f53B) |
| **Circle (Logic implementation)** | [`0x35a93A81E5e6f22c208f315E33B4a51859b74c5C`](https://sepolia-explorer.giwa.io/address/0x35a93A81E5e6f22c208f315E33B4a51859b74c5C) |

The v1 deployment (2026-07-24), which holds the demo circles, stays live; see [Deployed contracts](docs/deployment/deployed-contracts.md).

---

## Security Properties (Foundry Tested)

- **No Custodial Drain:** Funds leave the contract only via `closeRound` (to the round's fixed recipient) or `withdrawBond` (to the member). There is no owner/admin transfer path.
- **Solvency Invariant:** `balanceOf(circle) >= obligations()` (i.e. `totalBonds + escrowedPot`) is strictly maintained across 128,000 randomized state-machine call sequences via Foundry handler-driven invariant tests.
- **Reentrancy Prevention:** Every fund-moving function uses `nonReentrant` modifiers and follows the checks-effects-interactions pattern with pull-payments for bond withdrawals.
- **No-Show Slashing:** A member who fails to contribute is slashed up to their contribution amount from their bond, keeping the circle solvent without halting round transitions.
- **Verified Members Only (GIWA Dojang):** An organizer can require every member to be a GIWA Dojang Verified Address. On mainnet the issuer is Upbit Korea's identity check; on testnet it's the GIWA Playground's test issuer, which anyone can use. It is checked when the circle is created, and the verifier is fixed by the factory, so it can block a circle from being created but has no say over where funds go.
- **Input Hardening:** Initialize checks reject duplicate member addresses, zero addresses, and configurations with fewer than 2 participants.

---

## Development & Testing

Built with Foundry and Next.js.

### Smart Contracts:
```bash
# Build contracts
forge build

# Run unit, fuzz, and invariant tests
forge test -vvv          # 17 tests pass green

# Code formatting
forge fmt
```

### Web Frontend:
```bash
cd web
npm install
npm run dev   # launches local dev server at http://localhost:3005
```

---

## GASOK Submission Details

* **Project:** Jjan (짠)
* **Accelerator:** GASOK (GIWA × Upbit) MVP Build Phase
* **Tracks:** Consumer/Social · Mass Adoption · GIWA-Native
* **Developer:** Ritesh ([@Ritesh5969](https://x.com/Ritesh5969))
