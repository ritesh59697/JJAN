---
description: Trustless on-chain 곗돈 (kye) — rotating savings circles no organizer can rug.
---

# Introduction

**Jjan (짠)** rebuilds Korea's _kye_ (곗돈) — informal rotating savings clubs — as a
smart contract. Friends contribute a fixed amount each round, and the whole pot
rotates to one member at a time. The difference: the **contract** custodies every
won and pays the scheduled recipient automatically. There is no admin key and no
code path that can divert the pot, so an organizer cannot run off with it.

Built on **GIWA** — Upbit/Dunamu's Ethereum L2 — because a club of many small,
recurring payments only feels good on a fast, near-free chain.

{% hint style="success" %}
**Live and verified on GIWA Sepolia today.** Four contracts deployed and
with verified source code, and a solvency invariant that held across 128,000 randomized calls. See
[Deployed contracts](deployment/deployed-contracts.md).
{% endhint %}

## In one line

> Save with friends on-chain — the smart contract holds the pot, so no organizer
> can ever run off with it.

## Why it matters

| | Traditional _kye_ | Jjan |
| --- | --- | --- |
| Who holds the pot | The organizer | The contract |
| Organizer runs off | One decision away | No drain path exists |
| Record | A group chat | Every round on-chain |
| Reputation | Lives in memory | Follows your wallet |

## Try it

* [Practice circle](https://jjan-gamma.vercel.app/practice): play a full circle in
  about a minute. No wallet, nothing is sent or saved.
* [Open the app](https://jjan-gamma.vercel.app/): make a circle on the test network with
  pretend won.

## Where to go next

* New to the idea? Start with [The problem](concept/the-problem.md) and
  [How Jjan works](concept/how-it-works.md).
* Here for the engineering? Jump to [Architecture](technical/architecture.md) and
  the [Security model](technical/security-model.md).
* Want to verify it yourself? See [Deployed contracts](deployment/deployed-contracts.md)
  on the GIWA explorer.

## Project

Built for the **GASOK** accelerator (GIWA × Upbit) MVP Build Phase.
Tracks: Consumer/Social · Mass Adoption · GIWA-Native.
By **Ritesh** ([@Ritesh5969](https://x.com/Ritesh5969)).
