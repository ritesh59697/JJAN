# Testing & verification

Jjan is tested with Foundry — unit tests, a fuzz test, and a handler-driven
invariant — and the deployed contracts are source-verified on GIWA's explorer.

## Test suite

```bash
forge test -vvv
```

**All 46 tests pass**, covering:

* **Happy path** — a full three-round circle where everyone pays and each member
  receives the pot exactly once, with bonds returned intact and the contract
  drained to zero at the end.
* **No admin drain** — asserts there is no callable function that lets the
  organizer extract the pot.
* **Slashing** — a missed contribution is slashed from the no-show's bond into the
  pot, and reputation is updated (`-1` for the no-show, `+1` for payers).
* **Safe exit**: leaving returns the full bond, only before the start, only once and
  only for the caller. It is tested against reentrancy and a race with `start()`, and by
  a fuzz test (256 runs) where everyone ends up whole.
* **Invites**: a copied, stale or garbage signature is rejected, a leaked link takes no
  seat, and only wallets that asked can be placed in the order (two fuzz tests).
* **One transaction join**: someone else's signature cannot spend their money, a
  signature submitted early cannot block the join, and tokens without signed approvals
  still work the old way.
* **Guards** — cannot close a round early, cannot start before all members join,
  uninvited addresses cannot join, and members cannot contribute twice per round.
* **Verified members only** — a circle can't be created with an unverified member
  or one verified by a different issuer; a verified circle runs to completion; and
  a verification that lapses after creation can't stall the circle or lock funds.
* **Fuzz — pot conservation** (256 runs) — for any random subset of payers, the
  amount paid out equals contributions plus slashes.

## The solvency invariant

```
invariant_Solvency:  token.balanceOf(circle) ≥ circle.obligations()
```

A handler drives a live circle through randomized `join` / `leave` / `contribute` /
`closeRound` / `withdrawBond` call sequences, and the invariant is checked after
every step.

{% hint style="success" %}
**Result: held across 128,000 randomized calls with zero reverts.** The contract
never became insolvent under any sequence the fuzzer tried.
{% endhint %}

## Static analysis & schema

* Contracts compile clean under Solidity `0.8.24` with the optimizer enabled.
* Run `slither .` for static analysis before any mainnet deployment.

## On-chain verification

All four contracts are deployed to GIWA Sepolia and **source-verified via
Blockscout**, so anyone can read the exact source behind each address on the
explorer. The addresses are listed in
[Deployed contracts](../deployment/deployed-contracts.md).

Deployment cost was negligible — on the order of **$0** at GIWA's ~0.001 gwei gas
price.
