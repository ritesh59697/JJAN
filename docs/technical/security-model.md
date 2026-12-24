# Security model

Jjan is built so that no organizer or admin can take the pot. That is a property of the
code, and it is tested. The contracts have not had an outside audit yet.

## The non-custodial guarantee

{% hint style="success" %}
Funds leave a `Circle` through exactly **three** paths:

1. `closeRound()` → to the round's **fixed** recipient.
2. `leave()` → before the start, the full bond back to the **member** who posted it.
3. `withdrawBond()` → after the end, the rest of the bond back to the **member** who
   posted it.

There is no owner, no admin, no `selfdestruct`, and no arbitrary-call function. The
organizer has no more power over the pot than any other member.
{% endhint %}

## The solvency invariant

The core safety property:

```
token.balanceOf(circle)  ≥  totalBonds + escrowedPot   // i.e. obligations()
```

In plain terms: **the contract always holds enough tokens to cover everything it
owes** — every live bond and every unpaid contribution. If this ever broke, some
member's money would have become unbacked.

It is enforced by construction (every fund movement updates the accounting buckets
in lockstep) and verified by a Foundry **invariant test** that drives a live circle
through random `join` / `leave` / `contribute` / `closeRound` / `withdrawBond` sequences. See
[Testing & verification](testing-and-verification.md).

## Defensive measures

* **Reentrancy.** Every fund-moving function is `nonReentrant` and follows the
  checks-effects-interactions pattern. Token transfers happen last.
* **Pull payments for bonds.** Members withdraw their own bonds (`withdrawBond`)
  rather than the contract pushing funds, avoiding a class of failure and
  griefing bugs.
* **Leaving only touches your own bond.** Only the member can call `leave()`, only before
  the start, and it needs nobody's approval. If someone leaves just before `start()`, the
  start fails because a seat is empty.
* **A leaked invite link takes nothing.** It can add a request to a list. Only the
  organizer gives seats, and the link's signature names the wallet that asked.
* **Signed approvals cannot be stolen.** The signature names the owner, the circle and the
  amount. If someone submits it first, joining still works.
* **Access control.** Only factory-authorized circles may write to the
  `ReputationRegistry`; only the factory can authorize a circle. Scores cannot be
  forged.
* **Input hardening.** `initialize()` rejects zero-address members, duplicate
  members, and circles with fewer than two members. The initializer is one-shot.
* **Verified members only (optional).** The factory, not the organizer, fixes which
  Dojang registry and issuer count, and the check runs when a friend asks for a
  seat and when the circle is created. It can stop a circle being created, but it never touches funds, and a verification that lapses
  later can't stall a circle or lock bonds.
* **Deterministic payouts.** Because the recipient is fixed at creation, there is
  no ordering game to play and no randomness to manipulate in v1.

## `SafeERC20`

All token interactions use OpenZeppelin's `SafeERC20`, so non-standard ERC-20
return-value behaviour cannot silently break accounting.

## Known limitations

This is a testnet MVP; some hardening is deliberately deferred. See
[Roadmap & limitations](../roadmap.md). The main one: a bond softens a missed payment and
does not erase it. An outside audit and a Korean legal review come before any real money.
