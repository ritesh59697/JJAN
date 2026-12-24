"use client";

import { useEffect, useRef, useState } from "react";
import { useBlock } from "wagmi";
import type { Address } from "viem";
import { useReads } from "./reads";
import { abis } from "./contracts";

/** What this wallet should do in a circle now. The order is also how urgent it is. */
export const TODOS = ["pay", "close", "start", "join", "bond", "wait", "forming", "done"] as const;
export type Todo = (typeof TODOS)[number];
export const isUrgent = (t: Todo) => TODOS.indexOf(t) < TODOS.indexOf("wait");

export type Circle = {
  address: Address; members: Address[]; contribution: bigint; bond: bigint; token: Address;
  started: boolean; finished: boolean; round: number; ends: number; verifiedOnly: boolean;
  mine: boolean; pot: bigint; paid: boolean[]; joined: boolean[]; todo: Todo;
};

const FIELDS = ["members", "contribution", "bond", "token", "started", "finished", "currentRound", "roundStart", "roundDuration", "verifiedOnly"] as const;
const POLL = Number(process.env.NEXT_PUBLIC_HOME_POLL_MS ?? 10000);

/** Seconds on the chain's clock, which a phone set a minute wrong cannot disturb. */
export function useChainNow(enabled: boolean) {
  const { data: block } = useBlock({ query: { enabled, refetchInterval: 2000 } });
  const [now, setNow] = useState<number>();
  useEffect(() => {
    if (!block) return;
    const skew = Number(block.timestamp) - Date.now() / 1000;
    const tick = () => setNow(Math.floor(Date.now() / 1000 + skew));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [block]);
  return now;
}

/** Every circle in two requests. Undefined until the first answer. */
export function useCircles(list: Address[], me?: Address): Circle[] | undefined {
  const at = (address: Address) => ({ address, abi: abis.circle as any }) as const;
  const { data } = useReads({
    contracts: list.flatMap((c) => FIELDS.map((functionName) => ({ ...at(c), functionName }))),
    query: { enabled: list.length > 0, refetchInterval: POLL },
  });
  const found = list.map((address, i) => {
    const get = (f: (typeof FIELDS)[number]) => data?.[i * FIELDS.length + FIELDS.indexOf(f)]?.result;
    return {
      address, members: (get("members") as Address[]) ?? [], contribution: (get("contribution") as bigint) ?? 0n, bond: (get("bond") as bigint) ?? 0n,
      token: get("token") as Address, started: get("started") === true, finished: get("finished") === true, round: Number(get("currentRound") ?? 0),
      ends: Number(((get("roundStart") as bigint) ?? 0n) + ((get("roundDuration") as bigint) ?? 0n)), verifiedOnly: get("verifiedOnly") === true,
    };
  });
  // Who joined before the start, who paid this round, and what this wallet still has in there.
  const asks = found.flatMap((c) => [
    ...c.members.map((m) => (c.started ? { ...at(c.address), functionName: "paid", args: [BigInt(c.round), m] } : { ...at(c.address), functionName: "isMember", args: [m] })),
    ...(me ? [{ ...at(c.address), functionName: "bondOf", args: [me] }] : []),
  ]);
  const { data: more } = useReads({ contracts: asks, query: { enabled: !!data && asks.length > 0, refetchInterval: POLL } });
  const now = useChainNow(found.some((c) => c.started && !c.finished));
  const last = useRef<Circle[] | undefined>(undefined);
  if (list.length === 0) return [];
  if (!data || !more) return last.current; // a new round asks new questions, keep the old answers meanwhile

  let from = 0;
  return (last.current = found.map((c) => {
    const answers = more.slice(from, from + c.members.length).map((r) => r.result === true);
    const mineLeft = me ? ((more[from + c.members.length]?.result as bigint) ?? 0n) : 0n;
    from += c.members.length + (me ? 1 : 0);
    const seat = c.members.findIndex((m) => m.toLowerCase() === me?.toLowerCase());
    const mine = seat >= 0;
    const paid = c.started && !c.finished ? answers : c.members.map(() => false);
    const joined = c.started ? c.members.map(() => true) : answers;
    const todo: Todo =
      c.finished ? (mineLeft > 0n ? "bond" : "done")
      : c.started ? (mine && !paid[seat] ? "pay" : mine && now !== undefined && now >= c.ends ? "close" : "wait")
      : mine && joined.every(Boolean) ? "start" : mine && !joined[seat] ? "join" : "forming";
    return { ...c, mine, paid, joined, pot: c.contribution * BigInt(paid.filter(Boolean).length), todo };
  }));
}

// Names stay in the browser that learned them: from an invite link, or typed by hand.
const nameKey = (c: string) => `jjan_circle_name_${c.toLowerCase()}`;
const peopleKey = (c: string) => `jjan_circle_names_${c.toLowerCase()}`;
const EVENT = "jjan_name_update";
export function saveCircleName(circle: Address, name: string) {
  if (name.trim()) localStorage.setItem(nameKey(circle), name.trim());
  else localStorage.removeItem(nameKey(circle));
  window.dispatchEvent(new Event(EVENT));
}
export function savePeople(circle: Address, names: Record<string, string>) {
  const next = JSON.stringify(names);
  if (localStorage.getItem(peopleKey(circle)) === next) return;
  localStorage.setItem(peopleKey(circle), next);
  window.dispatchEvent(new Event(EVENT));
}
export function useNames(circle?: Address) {
  const [names, setNames] = useState<{ circle: string; people: Record<string, string> }>({ circle: "", people: {} });
  useEffect(() => {
    if (!circle) return;
    const read = () => {
      let people = {};
      try { people = JSON.parse(localStorage.getItem(peopleKey(circle)) ?? "{}"); } catch {}
      setNames({ circle: localStorage.getItem(nameKey(circle)) ?? "", people });
    };
    read();
    window.addEventListener(EVENT, read);
    return () => window.removeEventListener(EVENT, read);
  }, [circle]);
  return names;
}
/** What to call a member: you, a nickname, or the last four of the wallet. */
export const nameOf = (m: Address, me: string | undefined, people: Record<string, string>, you: string) =>
  m.toLowerCase() === me?.toLowerCase() ? you : people[m.toLowerCase()] || m.slice(-4).toUpperCase();

/** 200 seconds => "3:20", three days => "3 days": the biggest unit people would say. */
export function timeLeft(seconds: number, units: { days: string; hours: string }) {
  if (seconds >= 172800) return units.days.replace("{n}", String(Math.floor(seconds / 86400)));
  if (seconds >= 7200) return units.hours.replace("{n}", String(Math.floor(seconds / 3600)));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
