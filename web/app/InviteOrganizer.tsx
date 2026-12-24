"use client";

import { useEffect, useState } from "react";
import type { Address } from "viem";
import { abis } from "@/lib/contracts";
import { inviteUrl, linkAddress, newLinkKey, rememberLink, walletCode, type Ask, type Invite, type InviteLink } from "@/lib/invite";
import { useTx } from "@/lib/useTx";
import { useTranslation } from "@/lib/i18n";
import { TxLink } from "./TxLink";
import { IconArrowUp, IconArrowDown, IconCheck, IconClose } from "./icons";

/** The organizer's view of an open invite: share the link, see who asked, set the order,
 *  lock it. */
export function InviteOrganizer({
  link, invite, asks, names, onChange, onNewLink,
}: {
  link: InviteLink; invite: Invite; asks: Ask[]; names: Record<string, string>; onChange: () => void; onNewLink: (l: InviteLink) => void;
}) {
  const { t } = useTranslation();
  const [order, setOrder] = useState<Address[]>([invite.organizer]);
  const [copied, setCopied] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const { run, busy, hash, error } = useTx(onChange);
  const seats = Number(invite.seats);
  const url = inviteUrl(link);
  const linkWorks = linkAddress(link.key).toLowerCase() === invite.linkKey.toLowerCase();

  useEffect(() => {
    if (!copied) return;
    const id = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(id);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setCopyFailed(false);
    } catch {
      setCopyFailed(true); // some browsers inside chat apps have no clipboard
    }
  };
  const share = async () => {
    if (!navigator.share) return copy();
    await navigator.share({ title: link.name || "Jjan", text: t.invite.shareText, url }).catch(() => {});
  };
  const move = (i: number, by: number) =>
    setOrder((o) => {
      const n = [...o];
      [n[i], n[i + by]] = [n[i + by], n[i]];
      return n;
    });

  const call = { address: link.factory, abi: abis.factory as any };
  const lock = () => run(async () => ({ ...call, functionName: "lockOrder", args: [link.id, order] }));
  const replace = async () => {
    const key = newLinkKey();
    const ok = await run(async () => ({ ...call, functionName: "replaceLink", args: [link.id, linkAddress(key)] }));
    if (!ok) return;
    const next = { ...link, key };
    rememberLink(next);
    onNewLink(next);
  };

  const label = (a: Address) =>
    a.toLowerCase() === invite.organizer.toLowerCase() ? t.invite.you : names[a.toLowerCase()] || t.invite.noName;
  const waiting = asks.filter((a) => !order.some((o) => o.toLowerCase() === a.who.toLowerCase()));

  return (
    <>
      <h3>{t.invite.shareTitle}</h3>
      <p className="sub">{t.invite.shareDesc}</p>
      {linkWorks ? (
        <div className="row">
          <button onClick={share}>{t.invite.share}</button>
          <button className="ghost" onClick={copy}>{copied ? t.invite.copied : t.invite.copy}</button>
        </div>
      ) : (
        <p className="notice">{t.invite.linkOff}</p>
      )}

      {copyFailed && <p className="notice bad" role="alert">{t.wallet.copyFailed}</p>}

      <h3>{t.invite.askedTitle}</h3>
      {waiting.length === 0 ? (
        <p className="sub">{t.invite.nobodyYet}</p>
      ) : (
        <ul className="people">
          {waiting.map((a) => (
            <li key={a.who}>
              <span className="who-name">{label(a.who)}</span>
              <span className="mono code">{walletCode(a.who)}</span>
              <button className="chip-btn" disabled={order.length >= seats} onClick={() => setOrder([...order, a.who])}>{t.invite.giveSeat}</button>
            </li>
          ))}
        </ul>
      )}
      <p className="notice">{t.invite.checkCode}</p>

      <h3>{t.invite.orderTitle}</h3>
      <ol className="people">
        {order.map((a, i) => (
          <li key={a}>
            <span className="mono pos">{i + 1}</span>
            <span className="who-name">{label(a)}</span>
            <span className="mono code">{walletCode(a)}</span>
            <span className="moves">
              <button className="icon-btn" aria-label={t.invite.up} disabled={i === 0} onClick={() => move(i, -1)}><IconArrowUp /></button>
              <button className="icon-btn" aria-label={t.invite.down} disabled={i === order.length - 1} onClick={() => move(i, 1)}><IconArrowDown /></button>
              <button className="icon-btn" aria-label={t.invite.remove} onClick={() => setOrder(order.filter((o) => o !== a))}><IconClose size={16} /></button>
            </span>
          </li>
        ))}
        {!order.includes(invite.organizer) && order.length < seats && (
          <li><button className="chip-btn" onClick={() => setOrder([...order, invite.organizer])}>{t.invite.addMe}</button></li>
        )}
      </ol>
      <div className="row">
        <button onClick={lock} disabled={busy || order.length !== seats}>
          {order.length === seats ? (<><IconCheck /> {t.invite.lock}</>) : t.invite.lockWait.replace("{n}", String(seats - order.length))}
        </button>
        <button className="ghost" onClick={replace} disabled={busy}>{t.invite.replace}</button>
        {busy && <span className="pill">{t.detail.working}</span>}
        <TxLink hash={hash} />
      </div>
      <p className="notice">{t.invite.lockNotice}</p>
      {error && <p className="notice bad" role="alert">{error}</p>}
    </>
  );
}
