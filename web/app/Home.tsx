"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Address } from "viem";
import { isTeamCircle } from "@/lib/contracts";
import { isUrgent, nameOf, timeLeft, TODOS, useChainNow, useNames, type Circle } from "@/lib/circles";
import { useToken } from "@/lib/token";
import { useTranslation } from "@/lib/i18n";
import { Table } from "./Table";
import { MyInvites } from "./MyInvites";
import { IconArrowRight, IconCheck } from "./icons";

export const circleHref = (c: Address) => `#circle=${c}`;

/** The words for one circle, the same on the panel and on its card. */
function useWords(c: Circle, me?: Address) {
  const { t } = useTranslation();
  const { fmt } = useToken(c.token);
  const { circle, people } = useNames(c.address);
  const now = useChainNow(c.started && !c.finished);
  const n = c.members.length;
  const who = (i: number) => (c.members[i] ? nameOf(c.members[i], me, people, t.invite.you) : "");
  const left = now === undefined ? "…" : c.ends > now ? t.home.left.replace("{time}", timeLeft(c.ends - now, t.home)) : t.home.over;
  const turnIsMine = c.members[c.round]?.toLowerCase() === me?.toLowerCase();
  const turn = turnIsMine ? t.home.yourPot : t.home.theirPot.replace("{name}", who(c.round));
  const say = (s: string) => s.replace("{amount}", fmt(c.contribution)).replace("{bond}", fmt(c.bond)).replace("{joined}", String(c.joined.filter(Boolean).length)).replace("{total}", String(n));
  return {
    name: circle || t.home.unnamed.replace("{n}", String(n)), named: !!circle, left, turn, say,
    todo: c.todo === "close" && turnIsMine ? t.now.closeMine : say(t.home.todo[c.todo]),
    friends: c.members.map((_, i) => who(i)).join(", "), pot: fmt(c.contribution * BigInt(n)),
    detail: c.todo === "close" && turnIsMine ? left : c.started && !c.finished ? `${turn} ${left}` : c.finished ? t.home.allPaid : say(t.home.joinedOf),
    table: (
      <Table mini label={t.detail.tableLabel} amount="" caption="" fill={n ? c.paid.filter(Boolean).length / n : 0}
        seats={c.members.map((m, i) => ({ id: m, name: who(i), state: c.paid[i] ? "paid" : c.joined[i] ? "in" : "empty", isNext: !c.finished && i === c.round, isDone: i < c.round }))} />
    ),
  };
}

function Next({ c, me, more }: { c: Circle; me?: Address; more: number }) {
  const { t } = useTranslation();
  const w = useWords(c, me);
  return (
    <section className="todo">
      {w.table}
      <div>
        <p className="todo-for">{w.name}{isTeamCircle(c.members) && <span className="tagchip">{t.row.teamDemo}</span>}</p>
        <h1>{w.todo}</h1>
        <p className="sub">{w.detail}</p>
        <a className="btn" href={circleHref(c.address)}>{t.home.act[c.todo as keyof typeof t.home.act]} <IconArrowRight /></a>
        {more > 0 && <p className="todo-more">{t.home.moreToDo.replace("{n}", String(more))}</p>}
      </div>
    </section>
  );
}

function Card({ c, me, onHide }: { c: Circle; me?: Address; onHide: () => void }) {
  const { t } = useTranslation();
  const w = useWords(c, me);
  return (
    <li className="cc">
      <a href={circleHref(c.address)}>
        {w.table}
        <span className="cc-words">
          <strong>{w.name}</strong>
          <span className={isUrgent(c.todo) ? "cc-todo" : "cc-calm"}>{w.todo}</span>
          <span className="cc-more">{w.detail}</span>
          <span className="cc-more">{w.friends}</span>
          <span className="ci-tags">
            {isTeamCircle(c.members) && <span className="tagchip">{t.row.teamDemo}</span>}
            {c.verifiedOnly && <span className="tagchip verified"><IconCheck size={12} /> {t.row.verifiedChip}</span>}
          </span>
        </span>
      </a>
      <button className="cc-hide" onClick={onHide}>{t.home.hide}</button>
    </li>
  );
}

function Fold({ title, list, me, onHide }: { title: string; list: Circle[]; me?: Address; onHide: (c: Address) => void }) {
  if (list.length === 0) return null;
  return (
    <details className="fold">
      <summary>{title} <span className="fold-n">{list.length}</span></summary>
      <ul className="ccs">{list.map((c) => <Card key={c.address} c={c} me={me} onHide={() => onHide(c.address)} />)}</ul>
    </details>
  );
}

const HIDDEN = "jjan_hidden_circles";

/** Starts with what this person should do now, then their circles. Everything else is folded. */
export function Home({ circles, me }: { circles?: Circle[]; me?: Address }) {
  const { t } = useTranslation();
  const [hidden, setHidden] = useState<string[]>([]);
  useEffect(() => { try { setHidden(JSON.parse(localStorage.getItem(HIDDEN) ?? "[]")); } catch {} }, []);
  const keep = (next: string[]) => { setHidden(next); localStorage.setItem(HIDDEN, JSON.stringify(next)); };

  if (!circles) return <section className="todo loading" aria-busy="true"><p className="sub">{t.home.loading}</p></section>;
  const shown = circles.filter((c) => !hidden.includes(c.address.toLowerCase()));
  const hide = (c: Address) => keep([...hidden, c.toLowerCase()]);
  const mine = shown.filter((c) => c.mine);
  const active = mine.filter((c) => c.todo !== "done").sort((a, b) => TODOS.indexOf(a.todo) - TODOS.indexOf(b.todo) || a.ends - b.ends);
  const todo = active.filter((c) => isUrgent(c.todo));
  const rest = active.filter((c) => c !== todo[0]); // the first one is already in the panel

  return (
    <>
      {todo[0] ? (
        <Next c={todo[0]} me={me} more={todo.length - 1} />
      ) : (
        <section className="todo">
          <Table mini label={t.detail.tableLabel} amount="" caption="" fill={0} seats={[0, 1, 2, 3, 4].map((i) => ({ id: String(i), name: "", state: "empty" }))} />
          <div>
            <h1>{active.length ? t.home.calmTitle : t.home.emptyTitle}</h1>
            <p className="sub">{active.length ? t.home.calmDesc : t.home.emptyDesc}</p>
            <div className="row">
              <a className="btn" href="#new">{t.home.start}</a>
              {!active.length && <Link className="btn ghost" href="/practice">{t.landing.tryBtn}</Link>}
            </div>
          </div>
        </section>
      )}
      <MyInvites />
      <div className="home-head">
        <h2>{todo[0] ? t.home.more : t.home.yours}</h2>
        <div className="row">
          <Link className="btn ghost small" href="/join">{t.home.haveInvite}</Link>
          {todo[0] && <a className="btn small" href="#new">{t.home.start}</a>}
        </div>
      </div>
      {rest.length > 0 ? (
        <ul className="ccs">{rest.map((c) => <Card key={c.address} c={c} me={me} onHide={() => hide(c.address)} />)}</ul>
      ) : (
        <p className="empty">{t.home.noneActive}</p>
      )}
      <Fold title={t.home.finished} list={mine.filter((c) => c.todo === "done")} me={me} onHide={hide} />
      <Fold title={t.home.others} list={shown.filter((c) => !c.mine)} me={me} onHide={hide} />
      {hidden.length > 0 && <button className="chip-btn unhide" onClick={() => keep([])}>{t.dashboard.showAll.replace("{count}", String(hidden.length))}</button>}
    </>
  );
}
