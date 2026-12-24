"use client";

import { useState, useEffect } from "react";
import { useAccount } from "wagmi";
import { useReads } from "@/lib/reads";
import { type Address } from "viem";
import { abis, isTeamCircle } from "@/lib/contracts";
import { useToken } from "@/lib/token";
import { IconArrowRight, IconCheck, IconClose } from "./icons";
import { useTranslation } from "@/lib/i18n";

function short(a: string) {
  return `${a.slice(0, 6)}…${a.slice(-4)}`;
}

// A scannable circle summary for the list: status, round, pot, and whether the
// connected wallet is a member or up next, so you can read a circle without opening it.
export function CircleRow({ circle, onOpen, onHide }: { circle: Address; onOpen: () => void; onHide?: () => void }) {
  const { address } = useAccount();
  const { t } = useTranslation();

  const [localName, setLocalName] = useState<string | null>(null);

  useEffect(() => {
    const loadName = () => {
      const stored = localStorage.getItem(`jjan_circle_name_${circle.toLowerCase()}`);
      setLocalName(stored);
    };
    loadName();
    window.addEventListener("jjan_name_update", loadName);
    return () => window.removeEventListener("jjan_name_update", loadName);
  }, [circle]);
  const base = { address: circle, abi: abis.circle as any } as const;

  const { data } = useReads({
    contracts: [
      { ...base, functionName: "members" },
      { ...base, functionName: "contribution" },
      { ...base, functionName: "started" },
      { ...base, functionName: "finished" },
      { ...base, functionName: "currentRound" },
      // absent on v1 circles: the read fails and the chip just doesn't show
      { ...base, functionName: "verifiedOnly" },
      { ...base, functionName: "token" },
    ],
  });
  const { fmt } = useToken(data?.[6]?.result as Address | undefined);

  const loading = !data;
  const members = (data?.[0]?.result as Address[]) ?? [];
  const contribution = data?.[1]?.result as bigint | undefined | null;
  const started = data?.[2]?.result as boolean | undefined | null;
  const finished = data?.[3]?.result as boolean | undefined | null;
  const round = Number((data?.[4]?.result as bigint | undefined | null) ?? 0n);
  const verifiedOnly = data?.[5]?.result === true;

  const n = members.length;
  const pot = contribution !== undefined && contribution !== null ? contribution * BigInt(n) : undefined;
  const recipient = started === true && finished === false ? members[round] : undefined;
  const me = address?.toLowerCase();
  const isMine = !!me && members.some((m) => m.toLowerCase() === me);
  const myTurn = !!me && !!recipient && recipient.toLowerCase() === me;

  const status = loading 
    ? "Loading…" 
    : finished 
    ? t.row.finished 
    : started 
    ? t.row.roundN.replace("{num}", String(round + 1)).replace("{total}", String(n)) 
    : t.row.forming;
  const statusCls = started && !finished ? "ok" : "";

  return (
    <div className="circle-item" onClick={onOpen}>
      <div className="ci-main">
        <div className="ci-name">
          {localName ? (<>{localName} <span className="mono">{short(circle)}</span></>) : <span className="mono">{short(circle)}</span>}
        </div>
        <div className="ci-tags">
          {verifiedOnly && <span className="tagchip verified"><IconCheck size={12} /> {t.row.verifiedChip}</span>}
          {isTeamCircle(members) && <span className="tagchip">{t.row.teamDemo}</span>}
          {isMine && <span className="tagchip">{t.row.youreIn}</span>}
          {myTurn && <span className="tagchip turn">{t.row.yourTurn} <IconArrowRight size={12} /></span>}
        </div>
        <div className="ci-meta">
          {loading ? (
            <span className="skeleton" style={{ width: 160 }} />
          ) : (
            <>
              <span>{t.row.membersCount.replace("{count}", String(n))}</span>
              <i className="sep" />
              <span>{t.row.potCount.replace("{amount}", fmt(pot))}</span>
            </>
          )}
        </div>
      </div>
      <div className="ci-right">
        <span className={`pill ${statusCls}`}>{status}</span>
        {onHide && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onHide();
            }}
            className="hide-btn"
            aria-label={t.row.hide}
            title={t.row.hide}
          >
            <IconClose size={16} />
          </button>
        )}
        <span className="ci-open">{t.row.open} <IconArrowRight /></span>
      </div>
    </div>
  );
}
