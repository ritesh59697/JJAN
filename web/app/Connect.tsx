"use client";

import { useState, useRef, useEffect } from "react";
import { useAccount, useConnect, useConfig, useChainId, useSwitchChain, type Config } from "wagmi";
import { disconnect } from "wagmi/actions";
import { giwaTestnet } from "@/lib/chain";
import { useTranslation } from "@/lib/i18n";
import { IconChevronDown } from "./icons";

/** Sent when connecting fails, so the page can explain it next to the button. */
export const CONNECT_FAILED = "jjan_connect_failed";
export type ConnectProblem = "none" | "other"; // no wallet in this browser, or something else
const report = (detail: ConnectProblem) => window.dispatchEvent(new CustomEvent(CONNECT_FAILED, { detail }));

/** One wallet can end up saved twice: as the browser's wallet and as the one that announced
 *  itself. Removing only one leaves the page unable to connect again until a reload. */
async function disconnectAll(config: Config) {
  for (let left = config.connectors.length; left > 0 && config.state.current; left--) await disconnect(config);
}

export function Connect() {
  const { t } = useTranslation();
  const { address, isConnected } = useAccount();
  const { connect, connectors, isPending } = useConnect();
  const config = useConfig();
  const chainId = useChainId();
  const { switchChain } = useSwitchChain();

  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    if (!isDropdownOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isDropdownOpen]);

  if (!isConnected) {
    // The first is whatever the browser offers as its wallet. The rest announced themselves.
    const open = (i: number) =>
      connect({ connector: connectors[i] }, {
        onError: (e) => {
          if (e.name === "UserRejectedRequestError") return;
          if ((e.name as string) !== "ProviderNotFoundError") return report("other");
          if (connectors[i + 1]) open(i + 1);
          else report("none");
        },
      });
    const start = async () => {
      if (config.state.status === "disconnected") await disconnectAll(config); // clear a leftover
      open(0);
    };
    return (
      <button onClick={start} disabled={isPending}>
        {isPending ? t.wallet.connecting : t.wallet.connect}
      </button>
    );
  }

  const wrongChain = chainId !== giwaTestnet.id;

  return (
    <div className="connect-container" ref={dropdownRef}>
      <div className="row" style={{ flexWrap: "nowrap" }}>
        {wrongChain && (
          <button onClick={() => switchChain({ chainId: giwaTestnet.id })}>
            {t.wallet.switch}
          </button>
        )}
        <button
          className="pill ok wallet-trigger"
          onClick={() => setIsDropdownOpen(!isDropdownOpen)}
          aria-haspopup="true"
          aria-expanded={isDropdownOpen}
        >
          <span><span className="addr-head">{address?.slice(0, 6)}</span>…{address?.slice(-4)}</span>
          <IconChevronDown size={12} className={`chevron-icon ${isDropdownOpen ? "open" : ""}`} />
        </button>
      </div>

      {isDropdownOpen && (
        <div className="wallet-dropdown">
          <button
            className="disconnect-btn"
            onClick={() => {
              void disconnectAll(config);
              setIsDropdownOpen(false);
            }}
          >
            {t.wallet.disconnect}
          </button>
        </div>
      )}
    </div>
  );
}
