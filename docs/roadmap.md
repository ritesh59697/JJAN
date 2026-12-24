# Roadmap & limitations

Jjan's v1 is a real, verified MVP. Everything past "Now" is the fundable roadmap —
and the primitive underneath extends well beyond savings circles.

## Roadmap

{% tabs %}
{% tab title="Now" %}
Trustless rotating savings, **live and verified** on GIWA testnet. Contracts,
frontend and deployment are complete, and all 46 tests pass, including the solvency invariant.

New in version 1.2 (2026-12-24):

* **Invite link.** Friends ask for a seat from one link, and the order is locked before anyone pays.
* **One signature to join.** One free signature and one transaction, instead of two transactions.
* **Safe exit.** Anyone can leave before the start with the full bond.
* **Practice circle.** A full circle in about a minute with no wallet.
* **A script that closes due rounds.** It is in the repository (`scripts/keeper.mjs`) and is not running as a service yet. Until then any member can press the button.

Version 1.1 added circles for verified members only, using GIWA Dojang.
{% endtab %}

{% tab title="Next" %}
* **Session Keys / Autopay**: Allow users to authorize Jjan to pull round contributions automatically in the background without popups.
* **Rounds that close themselves**: Run the closing script as a service, so nobody has to press the button when time is up.
* **Social Login Onboarding**: Switch the wagmi connector to Privy/Dynamic for google/kakao social login signup.
* **Missed-round insurance pool**: Create a decentralized backup pool to cover default cases.
* **A real KRW stablecoin**: Swap for a bridged/canonical KRW stablecoin instead of `MockKRW`.
{% endtab %}

{% tab title="Then" %}
* **Gas Sponsorship**: Paymasters sponsor user gas fees entirely on GIWA to provide a zero-gas onboarding experience.
* **Security Audit & Korean Legal Review**: Complete a third-party smart contract audit and Korean regulatory review prior to any mainnet or real-KRW launch.
* **VRF Ordering**: Randomize payout schedules using on-chain entropy.
* **Credit Rating**: Leverage `ReputationRegistry` history for credit scores.
{% endtab %}

{% tab title="Scale" %}
The same escrow-and-rotate primitive extends to **group buying**, **community
insurance**, and **club/DAO treasuries** — Jjan is the first product on it, not the
last.
{% endtab %}
{% endtabs %}

## Known limitations (by design, testnet MVP)

These are conscious scope choices for the MVP, not oversights. None of them affect
the [custody guarantee](technical/security-model.md).

| Limitation | Plan |
| --- | --- |
| Uses `MockKRW`, not a real stablecoin | Swap for a bridged/canonical KRW stable on mainnet |
| Payout order is fixed, not randomized | Add VRF ordering (see roadmap: Then) |
| Leaving is only possible before the start. After that the bond protects the other members. | A started circle cannot stall: anyone can close a round once its time is up, even if members missed it. |
| Circles made before version 1.2 have no exit before the start | New circles have it. The app shows a note on the older ones. |
| Onboarding via injected wallet | Swap the connector for social login — the app is connector-agnostic |
| The bond need not cover a full contribution. Slashing is capped at `min(bond, contribution)`, so a member who takes their payout and then stops paying forfeits their bond but can still leave later rounds short. The circle stays solvent and correct. It just does not make the others whole. | Size the bond at or above one contribution, or hold a bond for several rounds. Reinforced by the insurance pool for missed rounds (see roadmap: Next) and by the public payment score. |

## Get involved

Built for the **GASOK** accelerator (GIWA × Upbit) by **Ritesh**
([@Ritesh5969](https://x.com/Ritesh5969)). See the live contracts on the
[GIWA explorer](deployment/deployed-contracts.md).
