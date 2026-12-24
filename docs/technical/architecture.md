# Architecture

Jjan is three small, focused contracts plus a testnet stablecoin. One `Circle`
implementation is deployed once; every savings club is a cheap **EIP-1167 clone**
of it.

## System overview

```mermaid
flowchart LR
    U([Organizer]) -->|openInvite · lockOrder| F[CircleFactory]
    U2 -->|askSeat| F
    F -->|clones + initializes| C[Circle #40;clone#41;]
    F -->|authorizes writer| R[ReputationRegistry]
    C -->|record score deltas| R
    M[MockKRW #40;ERC-20#41;] <-->|escrow / payout| C
    U2([Members]) -->|join · leave · contribute| C
    C -->|payout each round| U2
```

## The contracts

| Contract | Responsibility |
| --- | --- |
| **`CircleFactory`** | Deploys each circle as an EIP-1167 clone of the `Circle` implementation and authorizes it to write reputation. Indexes all circles. Also holds invites: the terms, who asked for a seat, and the locked order. |
| **`Circle`** | The escrow and rotation state machine of one club. Holds the stablecoin and enforces every rule: joins, leaving before the start, contributions, slashing, payouts, bond withdrawal. |
| **`ReputationRegistry`** | A single global contract holding a per-wallet reliability score. Only factory-authorized circles may write deltas; nobody can forge a score. |
| **`MockKRW`** | A KRW stablecoin for the testnet only, with an open faucet, used for contributions and bonds. It accepts signed approvals (EIP-2612), which is what makes joining one transaction. A real bridged/canonical stablecoin replaces it on mainnet. |

## Invite links

An invite holds no money, and no circle exists until the order is locked.

1. `openInvite` stores the terms and the public half of a throwaway key. The private half
   travels in the link after the `#`, so browsers do not send it to the web server.
2. `askSeat` needs a signature from that key over the asking wallet's own address. Copying
   someone else's request from the network is useless.
3. `lockOrder` can only be called by the organizer, and only with wallets that asked (or
   the organizer). It creates the circle with its order fixed.

`replaceLink` turns off a leaked link. Nicknames are stored encrypted with a secret that
is only in the link. `createCircle`, where the organizer lists every wallet, still works.

## Why clones

A production deployment will have thousands of circles. Deploying a full contract
per circle would be wasteful. Instead:

* The `Circle` **logic** is deployed exactly once (the "implementation").
* Each new circle is a **minimal proxy** (EIP-1167) that delegates to that logic,
  costing a small fraction of a full deployment.
* Because clones do not run constructors, `Circle` is configured through a one-shot
  `initialize()` guarded by an `initialized` flag.

## Resolving the factory ↔ registry dependency

The `ReputationRegistry` needs to know the factory address (only the factory may
authorize writers), and the factory needs the registry address. To keep both
immutable, deployment **precomputes** the factory's address with
`vm.computeCreateAddress` and passes it to the registry constructor, then deploys
the factory — asserting the real address matches the prediction. See
[Deploy it yourself](../deployment/deploy-guide.md).
