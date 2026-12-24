"use client";

import Link from "next/link";
import { useAccount, useReadContract } from "wagmi";
import { useReads } from "@/lib/reads";
import { zeroAddress } from "viem";
import { abis, addresses } from "@/lib/contracts";
import { inviteUrl, recallLink, type Invite } from "@/lib/invite";
import { useTranslation } from "@/lib/i18n";
import { IconArrowRight } from "./icons";

/** Invites this wallet opened and has not locked yet. The link's secret lives in the
 *  browser that made it, so on another device only the invites it knows are listed. */
export function MyInvites() {
  const { address } = useAccount();
  const { t } = useTranslation();
  const base = { address: addresses.factory, abi: abis.factory as any } as const;
  const { data: ids } = useReadContract({ ...base, functionName: "invitesOf", args: [address], query: { enabled: !!address } });
  const known = ((ids as bigint[] | undefined) ?? [])
    .map((id) => recallLink(addresses.factory, id))
    .filter((l) => l !== null)
    .reverse();
  const { data } = useReads({
    contracts: known.flatMap((l) => [
      { ...base, functionName: "invite", args: [l.id] },
      { ...base, functionName: "askCount", args: [l.id] },
    ]),
    query: { enabled: known.length > 0 },
  });
  const open = known
    .map((link, i) => ({ link, invite: data?.[i * 2]?.result as Invite | undefined, asked: data?.[i * 2 + 1]?.result as bigint | undefined }))
    .filter((r) => r.invite && r.invite.circle === zeroAddress);
  if (open.length === 0) return null;

  return (
    <div className="card">
      <h2>{t.invite.openTitle}</h2>
      {open.map(({ link, invite, asked }) => (
        <Link key={String(link.id)} className="circle-item" href={inviteUrl(link)}>
          <span className="ci-main">
            <strong>{link.name || t.invite.title}</strong>
            <span className="ci-meta">{t.invite.openRow.replace("{asked}", String(asked ?? 0n)).replace("{seats}", String(invite!.seats))}</span>
          </span>
          <span className="ci-open">{t.row.open} <IconArrowRight /></span>
        </Link>
      ))}
    </div>
  );
}
