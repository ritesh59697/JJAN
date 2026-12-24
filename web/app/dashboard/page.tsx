"use client";

import { useEffect, useState } from "react";
import { useAccount, useChainId, useSwitchChain } from "wagmi";
import { useIsMutating } from "@tanstack/react-query";
import { useReads } from "@/lib/reads";
import type { Address } from "viem";
import { abis, factories, NOT_DEPLOYED } from "@/lib/contracts";
import { giwaTestnet } from "@/lib/chain";
import { TopBar, NotWiredNotice } from "../TopBar";
import { ConnectCard } from "../ConnectCard";
import { Faucet } from "../Faucet";
import { CreateCircle } from "../CreateCircle";
import { CircleDetail } from "../CircleDetail";
import { MyInvites } from "../MyInvites";
import { CircleRow } from "../CircleRow";
import { IconArrowLeft } from "../icons";
import { useTranslation } from "@/lib/i18n";
import { Footer } from "../Footer";

export default function Dashboard() {
  const { isConnected, status } = useAccount();
  const chainId = useChainId();
  const { switchChain, isPending: switching } = useSwitchChain();
  const wrongChain = isConnected && chainId !== giwaTestnet.id;
  const [selected, setSelected] = useState<Address | null>(null);
  const [hiddenCircles, setHiddenCircles] = useState<string[]>([]);
  const { t } = useTranslation();

  useEffect(() => {
    const stored = localStorage.getItem("jjan_hidden_circles");
    if (stored) {
      try {
        setHiddenCircles(JSON.parse(stored));
      } catch (e) {
        console.error(e);
      }
    }
  }, []);

  const hideCircle = (addr: string) => {
    const next = [...hiddenCircles, addr.toLowerCase()];
    setHiddenCircles(next);
    localStorage.setItem("jjan_hidden_circles", JSON.stringify(next));
  };

  const unhideAll = () => {
    setHiddenCircles([]);
    localStorage.removeItem("jjan_hidden_circles");
  };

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
  const visibleList = list.filter((c) => !hiddenCircles.includes(c.toLowerCase()));

  return (
    <div className="container">
      <TopBar />
      {isConnected && !wrongChain && !NOT_DEPLOYED && (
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
          <Faucet />
          {selected ? (
            <>
              <button className="ghost back" onClick={() => setSelected(null)}>
                <IconArrowLeft /> {t.dashboard.allCircles}
              </button>
              <CircleDetail circle={selected} />
            </>
          ) : (
            <>
              <MyInvites />
              <CreateCircle onCreated={() => refetch()} />
              <div className="card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "4px" }}>
                  <h2 style={{ margin: 0 }}>{t.dashboard.circlesHeader}</h2>
                  {hiddenCircles.length > 0 && (
                    <button className="chip-btn" onClick={unhideAll}>
                      {t.dashboard.showAll.replace("{count}", String(hiddenCircles.length))}
                    </button>
                  )}
                </div>
                <p className="sub">{t.dashboard.createdCount.replace("{count}", String(list.length))}</p>
                {visibleList.length === 0 && (
                  <p className="empty">
                    {hiddenCircles.length > 0 ? t.dashboard.noCircles : t.dashboard.noCirclesNone}
                  </p>
                )}
                {visibleList.map((c) => (
                  <CircleRow key={c} circle={c} onOpen={() => setSelected(c)} onHide={() => hideCircle(c)} />
                ))}
              </div>
            </>
          )}
        </>
      )}
      <Footer />
    </div>
  );
}
