# How Jjan works

Jjan keeps the social ritual of a _kye_ intact and removes the trust it used to
require. The contract becomes the organizer — one that cannot lie, forget, or run
off with the money.

## The four-step flow

{% stepper %}
{% step %}
### Send one link

The organizer sets the amount per round, the bond, the round length and the number of
seats, then shares one invite link. Friends open it and ask for a seat. The link only
lets a wallet ask. It cannot take a seat or move money.
{% endstep %}

{% step %}
### Lock the order

The organizer gives out the seats and puts them in payout order. Both sides can compare a
short wallet code first, so a stranger with a leaked link does not slip in under a
friend's nickname. Locking the order creates the circle. From then on nobody can change
who is paid when, and everyone sees it before paying anything.
{% endstep %}

{% step %}
### Join with a bond

Each member joins with one free signature and one transaction, which also covers the
payments of every round. Money for a round still only moves when that member presses pay.
Until the circle starts, anyone can leave and get the full bond back in the same
transaction, without asking anyone.
{% endstep %}

{% step %}
### Pay in, take turns

Everyone pays the same amount each round. When the time is up anyone can close the round,
and the contract pays the friend whose turn it is. Nobody chooses the recipient at that
moment. Miss a round and up to one payment is taken from your bond into the pot.
{% endstep %}
{% endstepper %}

An organizer who already has every wallet address can still list them by hand instead of
sharing a link.

Circles made before version 1.2 keep their old rules: joining takes an approval and then a
second transaction, and there is no exit before the start. They still open in the app,
with a note that says so.

## What you see in the app

The app opens with the one thing you should do next, for example pay this round, and one
button for it. Your other circles are below. Each one has a small table with the friends in
payout order, who has paid and whose turn it is. Finished circles are folded away.

* **An invite takes three short steps**: who is at the table, how much and how often, and a
  last check. An invite made in the app is for 2 to 12 people.
* **Every circle has its own link**, so it can be saved or reloaded. The link only shows the
  circle. It gives nobody a seat.
* **The app asks before it closes a round someone has not paid.** It names them first. This
  is a warning in the app and not a rule in the contract: once the time is up, anyone can
  close the round.
* **After a payout** the circle's page says who got the last pot.
* **Nicknames** can only be read with the invite link. The app keeps them in the browser that
  opened it. In any other browser a friend shows as the last four characters of their wallet.

## What makes it trustless

* **The pot is never in a person's hands.** Contributions sit in the contract's
  escrow and can only move to the round's pre-agreed recipient.
* **The recipient is fixed in advance.** Payout order is set when the circle is
  created, so no one can manipulate who gets paid.
* **Everyone sees the same truth.** Every contribution, payout, and slash is an
  on-chain event.
* **Paying on time is remembered.** Every paid or missed round updates a public payment
  score for your wallet. It carries over between circles made with the same version.
  Version 1.2 has a new registry, so scores there start fresh. Older scores stay readable
  on the old registries.

## Verified members only

An organizer can require that every member is a GIWA **Verified Address**, recorded
on-chain by GIWA's Dojang attestation service. With Upbit Korea as the issuer (the
mainnet intent), that means the owner passed Upbit's identity check, so a member who
collects the pot early and then stops paying can't disappear behind a throwaway wallet.
Today's testnet build uses the GIWA Playground's test issuer, which anyone can use from
the [GIWA Playground](https://sepolia-playground.giwa.io/).

## What it cannot do

A contract cannot make a friend keep paying. Someone who is paid early can stop. Their
bond covers part of it until it runs out, and then later pots are smaller. Save with
people you know.

## Easy first, on chain underneath

A first time visitor can play a [practice circle](https://jjan-gamma.vercel.app/practice)
without a wallet. A real circle on the test network still needs a browser wallet such as
MetaMask or Rabby, and a little test ETH for fees. Social login is on the
[roadmap](../roadmap.md).

For exactly how this is enforced in code, see the
[Architecture](../technical/architecture.md) and
[Security model](../technical/security-model.md).
