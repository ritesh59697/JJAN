"use client";

import { useEffect, useState } from "react";
import { useAccount, useChainId, useReadContract, useSwitchChain } from "wagmi";
import { useReads } from "@/lib/reads";
import { zeroAddress, type Address } from "viem";
import { abis } from "@/lib/contracts";
import { giwaTestnet } from "@/lib/chain";
import { NAME_MAX, openName, parseInvite, sealName, signAsk, walletCode, type Ask, type Invite, type InviteLink } from "@/lib/invite";
import { useToken } from "@/lib/token";
import { useTx } from "@/lib/useTx";
import { useTranslation } from "@/lib/i18n";
import { savePeople } from "@/lib/circles";
import Link from "next/link";
import { IconArrowLeft } from "../icons";
import { TopBar } from "../TopBar";
import { Footer } from "../Footer";
import { ConnectCard } from "../ConnectCard";
import { CircleDetail } from "../CircleDetail";
import { InviteOrganizer } from "../InviteOrganizer";
import { TxLink } from "../TxLink";

const POLL = Number(process.env.NEXT_PUBLIC_INVITE_POLL_MS ?? 3000);
const PAGE = 100n; // asks read per call

export default function JoinPage() {
  const [link, setLink] = useState<InviteLink | null | undefined>(undefined); // undefined = not read yet
  const { t } = useTranslation();

  useEffect(() => {
    const read = () => setLink(parseInvite(window.location.hash));
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  return (
    <div className="container">
      <TopBar />
      {link === undefined ? null : link === null ? (
        <PasteLink />
      ) : (
        <InviteView
          key={`${link.factory}${link.id}`}
          link={link}
          onNewLink={(l) => {
            const p = new URLSearchParams(window.location.hash.slice(1));
            p.set("k", l.key.slice(2));
            window.history.replaceState(null, "", `#${p}`);
            setLink(l);
          }}
        />
      )}
      <Footer />
    </div>
  );
}

function InviteView({ link, onNewLink }: { link: InviteLink; onNewLink: (l: InviteLink) => void }) {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { switchChain, isPending: switching } = useSwitchChain();
  const { t } = useTranslation();
  const base = { address: link.factory, abi: abis.factory as any } as const;
  const id = link.id;

  const { data: inviteData, isError, refetch } = useReadContract({
    ...base,
    functionName: "invite",
    args: [id],
    query: { refetchInterval: (q) => ((q.state.data as Invite | undefined)?.circle ?? zeroAddress) === zeroAddress ? POLL : false },
  });
  const invite = inviteData as Invite | undefined;
  const locked = !!invite && invite.circle !== zeroAddress;

  const { data: count, refetch: refetchCount } = useReadContract({
    ...base, functionName: "askCount", args: [id], query: { refetchInterval: locked ? false : POLL },
  });
  const pages = Math.ceil(Number(count ?? 0n) / Number(PAGE));
  const { data: askPages, refetch: refetchAsks } = useReads({
    contracts: Array.from({ length: pages }, (_, i) => ({ ...base, functionName: "asks", args: [id, BigInt(i) * PAGE, PAGE] })),
    query: { enabled: pages > 0 },
  });
  useEffect(() => {
    if (pages > 0) refetchAsks();
  }, [count, pages, refetchAsks]);
  const asks = (askPages ?? []).flatMap((p) => (p.result as Ask[] | undefined) ?? []);

  // Nicknames, readable only with the link's secret.
  const [names, setNames] = useState<Record<string, string>>({});
  const askKey = asks.map((a) => a.who).join();
  useEffect(() => {
    let live = true;
    Promise.all(asks.map(async (a) => [a.who.toLowerCase(), await openName(link.key, a.note)] as const)).then(
      (e) => live && setNames(Object.fromEntries(e))
    );
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [askKey, link.key]);

  // The dashboard has no link to read names from, so it uses what this page learned.
  const people = { ...(invite ? { [invite.organizer.toLowerCase()]: t.invite.organizer } : {}), ...names };
  const known = JSON.stringify(people);
  useEffect(() => {
    if (!locked) return;
    savePeople(invite!.circle, JSON.parse(known));
    const slot = `jjan_circle_name_${invite!.circle.toLowerCase()}`;
    if (link.name && !localStorage.getItem(slot)) localStorage.setItem(slot, link.name);
  }, [locked, invite, known, link.name]);

  const { fmt, symbol } = useToken(invite?.token);
  const refresh = () => {
    refetch();
    refetchCount();
    refetchAsks();
  };

  if (isError) {
    return (
      <div className="card">
        <h2>{t.invite.badTitle}</h2>
        <p className="sub">{t.invite.badDesc}</p>
      </div>
    );
  }
  if (!invite) return <div className="card"><p className="sub">{t.invite.loading}</p></div>;

  const me = address?.toLowerCase();
  const isOrganizer = me === invite.organizer.toLowerCase();
  const asked = !!me && asks.some((a) => a.who.toLowerCase() === me);
  const wrongChain = isConnected && chainId !== giwaTestnet.id;
  const minutes = Number(invite.roundDuration) / 60;

  return (
    <>
      {!locked && (
        <div className="card">
          <h2>{link.name || t.invite.title}</h2>
          <p className="sub">{t.invite.terms
            .replace("{seats}", String(invite.seats))
            .replace("{amount}", `${fmt(invite.contribution)} ${symbol}`)
            .replace("{pot}", `${fmt(invite.contribution * invite.seats)} ${symbol}`)}</p>
          <div className="stat">
            <div><div className="n">{fmt(invite.contribution)}</div><div className="l">{t.invite.perRound}</div></div>
            <div><div className="n">{fmt(invite.bond)}</div><div className="l">{t.invite.bond}</div></div>
            <div><div className="n">{t.invite.minutes.replace("{n}", minutes.toLocaleString("en-US"))}</div><div className="l">{t.invite.roundLength}</div></div>
          </div>
        </div>
      )}

      {!isConnected ? (
        <ConnectCard title={t.invite.connectTitle} desc={t.invite.connectDesc} invite />
      ) : wrongChain ? (
        <div className="card">
          <h2>{t.dashboard.switchNetwork}</h2>
          <button onClick={() => switchChain({ chainId: giwaTestnet.id })} disabled={switching}>
            {switching ? t.dashboard.switching : t.dashboard.switchNetwork}
          </button>
        </div>
      ) : locked ? (<>
        <Link className="btn ghost small back" href="/dashboard"><IconArrowLeft /> {t.home.back}</Link>
        <CircleDetail circle={invite.circle} name={link.name} names={people} outsiderNote={asked ? t.invite.notPicked : t.invite.full} />
      </>) : (
        <div className="card">
          {isOrganizer ? (
            <InviteOrganizer link={link} invite={invite} asks={asks} names={names} onChange={refresh} onNewLink={onNewLink} />
          ) : asked ? (
            <>
              <h2>{t.invite.askedDone}</h2>
              <p className="sub">{t.invite.askedDoneDesc}</p>
              <p className="wallet-code mono">{walletCode(address!)}</p>
              <p className="notice">{t.invite.askedDoneWait}</p>
            </>
          ) : (
            <AskSeat link={link} me={address!} onAsked={refresh} />
          )}
        </div>
      )}
    </>
  );
}

/** For someone who opened the site inside a wallet app and has the invite copied. */
function PasteLink() {
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const [bad, setBad] = useState(() => window.location.hash.length > 1);
  const open = () => {
    const hash = text.slice(text.indexOf("#") + 1).trim();
    if (parseInvite(hash)) window.location.hash = hash;
    else setBad(true);
  };
  return (
    <div className="card">
      <h2>{bad ? t.invite.badTitle : t.invite.pasteTitle}</h2>
      <p className="sub">{bad ? t.invite.badDesc : t.invite.pasteDesc}</p>
      <label htmlFor="paste">{t.invite.pasteLabel}</label>
      <input id="paste" type="text" autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} />
      <div className="row" style={{ marginTop: 16 }}>
        <button onClick={open} disabled={!text.trim()}>{t.invite.pasteBtn}</button>
      </div>
    </div>
  );
}

function AskSeat({ link, me, onAsked }: { link: InviteLink; me: Address; onAsked: () => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const { run, busy, hash, error } = useTx(onAsked);
  const ask = () =>
    run(async () => ({
      address: link.factory,
      abi: abis.factory as any,
      functionName: "askSeat",
      args: [link.id, await sealName(link.key, name), await signAsk(link, me)],
    }));
  return (
    <>
      <h2>{t.invite.askTitle}</h2>
      <p className="sub">{t.invite.askDesc}</p>
      <label htmlFor="nick">{t.invite.nickname}</label>
      <input id="nick" type="text" maxLength={NAME_MAX} value={name} onChange={(e) => setName(e.target.value)} placeholder={t.invite.nicknameHint} />
      <div className="row" style={{ marginTop: 14 }}>
        <button onClick={ask} disabled={busy || !name.trim()}>{t.invite.ask}</button>
        {busy && <span className="pill">{t.detail.working}</span>}
        <TxLink hash={hash} />
      </div>
      <p className="notice">{t.invite.askNotice}</p>
      {error && <p className="notice bad" role="alert">{error}</p>}
    </>
  );
}
