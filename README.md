# Jjan (짠) — Trustless On-Chain Savings Circle (Kye)

![Jjan Landing Page](web/public/landing_screenshot.png)

Korea's _kye_ (곗돈) — informal rotating savings clubs among friends and family — moves billions of won a year on nothing but social trust. However, organizers frequently run off with the pooled funds. 

**Jjan removes the trust.** A smart contract that nobody controls escrows every member's contribution and pays the rotating recipient automatically each round. There is no admin key, owner role, or code path that can divert the pot, so an organizer cannot run off with it. What a contract cannot do is make a friend keep paying: see [limitations](docs/roadmap.md).

Built on **GIWA** (Upbit/Dunamu's OP Stack L2) because a club of many small, recurring payments is only viable on a fast, near-free chain.

---

## Live Resources

* **Phase 4 Pitch Video:** https://youtu.be/rWstc8t16OM
* **MVP Demo Video (with live payout):** https://youtu.be/Ifl9NLPp6L8
* **GitBook Product Documentation:** https://ritesh5969.gitbook.io/jjan-docs/
* **Live MVP Application:** https://jjan-gamma.vercel.app/

---

## Deployed Contracts (GIWA Sepolia testnet, v1.2)

All contracts are verified on the block explorer:

| Contract | Address |
|---|---|
| **CircleFactory** | [`0x316c540843E9631C1D54E4B00487B158cF7CaDde`](https://sepolia-explorer.giwa.io/address/0x316c540843E9631C1D54E4B00487B158cF7CaDde) |
| **ReputationRegistry** | [`0x847692d660DDeB5eF840DC6C54DF1438c23fb017`](https://sepolia-explorer.giwa.io/address/0x847692d660DDeB5eF840DC6C54DF1438c23fb017) |
| **MockKRW (mKRW)** | [`0xAB31E406f17E5748A178fFB39756A8fCC0b0193b`](https://sepolia-explorer.giwa.io/address/0xAB31E406f17E5748A178fFB39756A8fCC0b0193b) |
| **Circle (Logic implementation)** | [`0xC7ccCE212727d1F6e09Ac9EB4394e30a6c76d101`](https://sepolia-explorer.giwa.io/address/0xC7ccCE212727d1F6e09Ac9EB4394e30a6c76d101) |

Version 1.2 (2026-12-24) adds an invite link, joining with one signature and one transaction, and a safe exit before the start. There is also a [practice circle](https://jjan-gamma.vercel.app/practice) that needs no wallet.

Versions 1 and 1.1 still work and their circles still open in the app. Payment scores start fresh on the new registry, and older scores stay on the old ones. All addresses are in [Deployed contracts](docs/deployment/deployed-contracts.md).

---

## Security Properties (Foundry Tested)

- **No Custodial Drain:** Funds leave the contract only via `closeRound` (to the round's fixed recipient), or back to the member who posted the bond: `leave` before the start, `withdrawBond` after the end. There is no owner/admin transfer path.
- **Solvency Invariant:** `balanceOf(circle) >= obligations()` (i.e. `totalBonds + escrowedPot`) is strictly maintained across 128,000 randomized state-machine call sequences via Foundry handler-driven invariant tests.
- **Reentrancy Prevention:** Every fund-moving function uses `nonReentrant` modifiers and follows the checks-effects-interactions pattern with pull-payments for bond withdrawals.
- **Safe Exit:** Until the circle starts, any member can call `leave` and get the full bond back in the same transaction. Nobody has to approve it.
- **Invite Links:** A link only lets a wallet ask for a seat. The organizer gives the seats, and the circle is created with its order already fixed, before anyone pays.
- **Missed Payments:** A member who fails to contribute is slashed up to their contribution amount from their bond, so rounds keep moving. If the bond is smaller than the payment, that pot is smaller too.
- **Verified Members Only (GIWA Dojang):** An organizer can require every member to be a GIWA Dojang Verified Address. On mainnet the issuer is Upbit Korea's identity check. On testnet it's the GIWA Playground's test issuer, which anyone can use. It is checked when a friend asks for a seat and when the circle is created, and the verifier is fixed by the factory, so it can block a circle from being created but has no say over where funds go.
- **Input Hardening:** Initialize checks reject duplicate member addresses, zero addresses, and configurations with fewer than 2 participants.

---

## Development & Testing

Built with Foundry and Next.js.

### Smart Contracts:
```bash
# Build contracts
forge build

# Run unit, fuzz, and invariant tests
forge test -vvv          # 46 tests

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
