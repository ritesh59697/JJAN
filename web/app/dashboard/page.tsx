"use client";

import { useEffect, useState } from "react";
import { useAccount, useChainId, useSwitchChain } from "wagmi";
import { useIsMutating, useQueryClient } from "@tanstack/react-query";
import { useReads } from "@/lib/reads";
import type { Address } from "viem";
import { useCircles } from "@/lib/circles";
import { abis, factories, NOT_DEPLOYED } from "@/lib/contracts";
import { giwaTestnet } from "@/lib/chain";
import { TopBar, NotWiredNotice } from "../TopBar";
import { ConnectCard } from "../ConnectCard";
import { Faucet } from "../Faucet";
import { CreateCircle } from "../CreateCircle";
import { CircleDetail } from "../CircleDetail";
import { Home } from "../Home";
import { IconArrowLeft } from "../icons";
import { useTranslation } from "@/lib/i18n";
import { Footer } from "../Footer";

export default function Dashboard() {
  const { isConnected, status } = useAccount();
  const chainId = useChainId();
  const { switchChain, isPending: switching } = useSwitchChain();
  const wrongChain = isConnected && chainId !== giwaTestnet.id;
  const { t } = useTranslation();
  const { address } = useAccount();

  // #new and #circle=0x.. are real links, so back, reload and sharing all work.
  // Moving between them reads the chain again, so home never repeats what you just did.
  const client = useQueryClient();
  const [view, setView] = useState("");
  useEffect(() => {
    const read = () => { client.invalidateQueries({ queryKey: ["reads"] }); setView(window.location.hash.slice(1)); window.scrollTo({ top: 0, behavior: "instant" }); };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [client]);

  // wagmi restores the injected connection on the client, so the first paint
  // always reads as disconnected. Wait for that to settle before deciding which
  // guard to show, otherwise a connected user gets a flash of "connect wallet".
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  // When the visitor pressed the button themselves the card stays, so it can say what went wrong.
  const asking = useIsMutating({ mutationKey: ["connect"] }) > 0;
  const settling = !mounted || (!asking && (status === "connecting" || status === "reconnecting"));

  // Newest factory first, newest circle first inside each.
  const { data: circles, refetch } = useReads({
    contracts: factories.map((address) => ({ address, abi: abis.factory as any, functionName: "allCircles" })),
    query: { enabled: !NOT_DEPLOYED && isConnected && !wrongChain },
  });
  const list = (circles ?? []).flatMap((r) => [...((r.result as Address[] | undefined) ?? [])].reverse());
  const all = useCircles(list, address);
  // Only circles our own factories made: a link must never open someone else's contract.
  const wanted = new URLSearchParams(view).get("circle")?.toLowerCase();
  const selected = list.find((c) => c.toLowerCase() === wanted);

  return (
    <div className="container">
      <TopBar />
      {isConnected && !wrongChain && !NOT_DEPLOYED && !view && (
        <p className="tag net">
          {t.topBar.connectedTo} {giwaTestnet.name} {t.topBar.testnetNotice}
        </p>
      )}

      <NotWiredNotice />

      {settling ? (
        <div className="card">
          <p className="sub">{t.dashboard.checkingWallet}</p>
        </div>
      ) : !isConnected ? (
        <ConnectCard title={t.dashboard.connectWallet} desc={t.dashboard.connectDesc} />
      ) : wrongChain ? (
        <div className="card">
          <h2>{t.dashboard.switchNetwork}</h2>
          <p className="sub">
            {t.dashboard.wrongChainDesc.replace("{id}", String(giwaTestnet.id))}
          </p>
          <button onClick={() => switchChain({ chainId: giwaTestnet.id })} disabled={switching}>
            {switching ? t.dashboard.switching : t.dashboard.switchNetwork}
          </button>
        </div>
      ) : (
        <>
          {(wanted || view === "new") && <a className="btn ghost small back" href="#"><IconArrowLeft /> {t.home.back}</a>}
          {view === "new" ? (
            <CreateCircle onCreated={(c) => { refetch(); window.location.hash = c ? `circle=${c}` : ""; }} />
          ) : selected ? (
            <CircleDetail key={selected} circle={selected} />
          ) : wanted && circles ? (
            <div className="card"><h2>{t.home.unknownTitle}</h2><p className="sub">{t.home.unknownDesc}</p></div>
          ) : wanted ? (
            <div className="card"><p className="sub">{t.home.loading}</p></div>
          ) : (
            <Home circles={circles ? all : undefined} me={address} />
          )}
          <Faucet />
        </>
      )}
      <Footer />
    </div>
  );
}
