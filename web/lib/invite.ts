"use client";

// Invite links. The part after # never reaches a server. It carries:
//   f = factory, i = invite id, k = the link's secret key, n = circle name (optional)
// The key does two jobs: it signs the asker's own wallet address (so a copied transaction
// is useless to anyone else) and it encrypts nicknames, which are stored on chain.

import {
  bytesToHex, concat, encodeAbiParameters, getAddress, hexToBytes, isAddress, isHex, keccak256, stringToHex,
  type Address, type Hex,
} from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { giwaTestnet } from "./chain";
import { factories } from "./contracts";

export type InviteLink = { factory: Address; id: bigint; key: Hex; name: string };

export type Invite = {
  organizer: Address;
  token: Address;
  contribution: bigint;
  roundDuration: bigint;
  bond: bigint;
  seats: bigint;
  verifiedOnly: boolean;
  linkKey: Address;
  circle: Address;
};
export type Ask = { who: Address; note: Hex };

export const NAME_MAX = 40; // circle names and nicknames, in characters
export const newLinkKey = generatePrivateKey;
export const linkAddress = (key: Hex) => privateKeyToAccount(key).address;

export function inviteUrl({ factory, id, key, name }: InviteLink) {
  const p = new URLSearchParams({ f: factory, i: id.toString(), k: key.slice(2) });
  if (name) p.set("n", name);
  return `${window.location.origin}/join#${p}`;
}

/** Null for anything malformed, or a factory this app doesn't know. The second check
 *  matters: a link must never be able to point the app at someone else's contract. */
export function parseInvite(hash: string): InviteLink | null {
  const p = new URLSearchParams(hash.replace(/^#/, ""));
  const f = p.get("f") ?? "";
  const i = p.get("i") ?? "";
  const key = `0x${p.get("k") ?? ""}` as Hex;
  if (!isAddress(f, { strict: false }) || !/^\d{1,18}$/.test(i)) return null;
  if (!isHex(key) || key.length !== 66) return null;
  if (!factories.some((a) => a.toLowerCase() === f.toLowerCase())) return null;
  return { factory: getAddress(f), id: BigInt(i), key, name: (p.get("n") ?? "").slice(0, NAME_MAX) };
}

/** Signs what CircleFactory.askDigest returns for this wallet. */
export function signAsk(link: InviteLink, who: Address) {
  const digest = keccak256(
    encodeAbiParameters(
      [{ type: "uint256" }, { type: "address" }, { type: "uint256" }, { type: "address" }],
      [BigInt(giwaTestnet.id), link.factory, link.id, who]
    )
  );
  return privateKeyToAccount(link.key).signMessage({ message: { raw: digest } });
}

const noteKey = (key: Hex) =>
  crypto.subtle.importKey(
    "raw",
    hexToBytes(keccak256(concat([stringToHex("jjan nickname"), key]))) as BufferSource,
    "AES-GCM",
    false,
    ["encrypt", "decrypt"]
  );
const IV = 12;

export async function sealName(key: Hex, name: string): Promise<Hex> {
  const text = name.trim().slice(0, NAME_MAX);
  if (!text) return "0x";
  const iv = crypto.getRandomValues(new Uint8Array(IV));
  const box = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await noteKey(key), new TextEncoder().encode(text));
  return concat([bytesToHex(iv), bytesToHex(new Uint8Array(box))]);
}

/** Empty when there is no nickname, or it was sealed with a link that was replaced. */
export async function openName(key: Hex, note: Hex): Promise<string> {
  try {
    const raw = hexToBytes(note);
    if (raw.length <= IV) return "";
    const plain = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: raw.slice(0, IV) as BufferSource },
      await noteKey(key),
      raw.slice(IV) as BufferSource
    );
    return new TextDecoder().decode(plain).slice(0, NAME_MAX);
  } catch {
    return "";
  }
}

// The organizer's browser remembers its links, so the dashboard can show them again.
const slot = (factory: Address, id: bigint) => `jjan_invite_${factory.toLowerCase()}_${id}`;
export function rememberLink(link: InviteLink) {
  localStorage.setItem(slot(link.factory, link.id), JSON.stringify({ key: link.key, name: link.name }));
}
export function recallLink(factory: Address, id: bigint): InviteLink | null {
  try {
    const v = JSON.parse(localStorage.getItem(slot(factory, id)) ?? "null");
    return v ? { factory, id, key: v.key, name: v.name ?? "" } : null;
  } catch {
    return null;
  }
}

/** What friends read out to each other. Eight characters, because four are quick to
 *  imitate with a made up wallet. */
export const walletCode = (a: string) => `${a.slice(-8, -4)} ${a.slice(-4)}`.toUpperCase();
