"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { ReceiptInfo, LineItem } from "@/components/payment-success-card";
import { useAccount, useDisconnect, useReadContract } from "wagmi";
import { formatMoney } from "@/lib/invoices";
import { formatUnits, parseAbi } from "viem";
import { PayerIcon } from "@/components/payer-design-icons";
import { createIdempotencyKey } from "@/lib/idempotency-key";
import {
  DEFAULT_RECOMMENDED_CHAIN_NAME,
  circleTestnetUsdcNetworks,
  formatNetworkLabel,
  getCircleTestnetUsdcNetworkForChainId,
  getEvmWalletNetwork,
  getWalletNetwork,
  resolveCheckoutSource,
  shortenHex,
} from "@/lib/wallet/networks";
import type { WalletAsset } from "@/lib/wallet/types";
import { useCheckoutNetwork } from "./use-checkout-network";
import { EvmWalletCard } from "./evm-wallet-card";
import { WalletProviders } from "./wallet-providers";
import { LivePaymentFlow } from "./live-payment-flow";
import { lockPayerDialogBackground, trapPayerDialogFocus } from "./payer-dialog";

export type InvoiceWalletCheckoutProps = {
  onSettled?: () => void;
  autoOpen?: boolean;
  shareToken: string;
  invoiceNumber: string;
  amountMinor: number;
  currency: string;
  status: string;
  destinationNetwork?: string | null;
  destinationNetworks?: string[];
  recipientAddress?: string | null;
  businessName?: string | null;
  logoUrl?: string | null;
  issueDate?: string | null;
  dueDate?: string | null;
  sellerFooter?: string | null;
  lineItems?: LineItem[] | null;
  subtotalMinor?: number | null;
  taxRateBps?: number | null;
  discountMinor?: number | null;
  sellerDetails?: {
    email?: string | null;
    phone?: string | null;
    address?: string | null;
    website?: string | null;
    taxId?: string | null;
    founderName?: string | null;
    founderTitle?: string | null;
    reviewUrl?: string | null;
  } | null;
};

type AssetResponse = { assets: WalletAsset[] };

const mockTerminalMessages: Record<string, string> = {
  SUCCESS: "Simulation complete: mock success only. No funds moved, and the invoice remains unpaid.",
  FAILED: "Simulation ended as failed. No funds moved, and the invoice remains unpaid.",
  REFUNDED: "Simulation ended as refunded. No funds moved, and the invoice remains unpaid.",
  INCOMPLETE_DEPOSIT: "Simulation ended with an incomplete deposit. No funds moved, and the invoice remains unpaid.",
  QUOTE_EXPIRED: "The simulated quote expired. No funds moved, and the invoice remains unpaid.",
};

const POPULAR_SYMBOLS = ["USDC", "USDT", "ETH"] as const;

function InvoiceWalletCheckoutContent({
  shareToken,
  invoiceNumber,
  amountMinor,
  currency,
  status,
  destinationNetwork,
  destinationNetworks = destinationNetwork ? [destinationNetwork] : [],
  recipientAddress,
  onSettled,
  autoOpen = false,
}: InvoiceWalletCheckoutProps) {
  const { address: evmAddress, chainId: evmChainId, isConnected: isEvmConnected, connector: evmConnector } = useAccount();
  const { disconnectAsync } = useDisconnect();
  const { switchNetwork, refreshNetwork: refreshEvmNetwork, isSwitchingChain } = useCheckoutNetwork();
  const router = useRouter();

  const [optionsOpen, setOptionsOpen] = useState(false);
  const [executionBusy, setExecutionBusy] = useState(false);
  const optionsDialogRef = useRef<HTMLDivElement>(null);
  const [attempt, setAttempt] = useState<{ id: string; status: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [flowError, setFlowError] = useState("");
  const [assets, setAssets] = useState<WalletAsset[]>([]);
  const [selectedSymbol, setSelectedSymbol] = useState("USDC");
  const [selectedDestinationNetwork, setSelectedDestinationNetwork] = useState<string>(() => destinationNetwork ?? destinationNetworks[0] ?? "base-sepolia");
  const [selectedSourceNetworkKey, setSelectedSourceNetworkKey] = useState<string>(() => resolveCheckoutSource(isEvmConnected ? evmChainId : undefined, selectedDestinationNetwork).key);
  const [sourceNetworkManuallySelected, setSourceNetworkManuallySelected] = useState(false);
  const [showAdvancedNetworks, setShowAdvancedNetworks] = useState(false);
  const [switchError, setSwitchError] = useState("");
  const [loadingAssets, setLoadingAssets] = useState(true);
  const [assetError, setAssetError] = useState(false);
  const [liveQuotesEnabled, setLiveQuotesEnabled] = useState(false);
  const [capabilityError, setCapabilityError] = useState("");
  const [loadingCapabilities, setLoadingCapabilities] = useState(true);
  const [reviewRequest, setReviewRequest] = useState(0);
  const [activeMode, setActiveMode] = useState<"live" | "mock">("live");

  const [storedAttemptId, setStoredAttemptId] = useState<string | null>(null);
  const [storedAttemptSettled, setStoredAttemptSettled] = useState(false);
  const [storedReceipts, setStoredReceipts] = useState<ReceiptInfo[]>([]);
  const payable = status === "open" || status === "overdue";

  // Safe internal feature gate: only allow simulation in non-production when explicitly enabled
  const allowSimulation = process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_ENABLE_PAYMENT_SIMULATION === "true";

  // Authoritative page refresh recovery check
  useEffect(() => {
    let active = true;
    try {
      const saved = typeof window !== "undefined"
        ? window.localStorage.getItem(`nodus:live-attempt:${shareToken}`)
        : null;
      if (saved && /^[0-9a-f-]{36}$/i.test(saved)) {
        setStoredAttemptId(saved);
        void fetch(`/api/pay/${encodeURIComponent(shareToken)}/attempt/${encodeURIComponent(saved)}/status`, {
          cache: "no-store",
        })
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (!active || !data) return;
            if (data.settled || data.attempt?.status === "SUCCESS") {
              setStoredAttemptSettled(true);
              if (Array.isArray(data.receipts)) {
                setStoredReceipts(data.receipts);
              }
              window.localStorage.removeItem(`nodus:live-attempt:${shareToken}`);
            } else if (data.attempt?.status === "FAILED" || data.expired) {
              window.localStorage.removeItem(`nodus:live-attempt:${shareToken}`);
              setStoredAttemptId(null);
            }
          })
          .catch(() => {
            // Keep storedAttemptId to let LivePaymentFlow continue polling
          });
      }
    } catch {
      // Ignore local storage read errors
    }
    return () => {
      active = false;
    };
  }, [shareToken]);

  // Detect active network reactively
  const detectedEvmNetwork = useMemo(() => {
    if (!isEvmConnected) return null;
    return getEvmWalletNetwork(evmChainId) ?? null;
  }, [isEvmConnected, evmChainId]);

  useEffect(() => {
    if (sourceNetworkManuallySelected) return;
    const suggestedNetwork = getCircleTestnetUsdcNetworkForChainId(isEvmConnected ? evmChainId : undefined);
    if (suggestedNetwork) setSelectedSourceNetworkKey(suggestedNetwork.key);
  }, [evmChainId, isEvmConnected, sourceNetworkManuallySelected]);

  useEffect(() => { if (destinationNetworks.length && !destinationNetworks.includes(selectedDestinationNetwork)) setSelectedDestinationNetwork(destinationNetworks[0]); }, [destinationNetworks, selectedDestinationNetwork]);

  const selectedSourceNetwork = useMemo(
    () => sourceNetworkManuallySelected
      ? circleTestnetUsdcNetworks.find((network) => network.key === selectedSourceNetworkKey) ?? resolveCheckoutSource(evmChainId, selectedDestinationNetwork)
      : resolveCheckoutSource(isEvmConnected ? evmChainId : undefined, selectedDestinationNetwork),
    [selectedSourceNetworkKey, sourceNetworkManuallySelected, isEvmConnected, evmChainId, selectedDestinationNetwork],
  );
  const selectedSourceWalletNetwork = getWalletNetwork(selectedSourceNetwork.key) ?? null;
  const isWrongChainForRoute = Boolean(isEvmConnected && evmChainId !== selectedSourceNetwork.chainId);
  const isUnsupportedEvmNetwork = Boolean(isEvmConnected && (!detectedEvmNetwork || isWrongChainForRoute));

  useEffect(() => {
    if (!isEvmConnected || !evmConnector) return;
    let syncing = false;
    const syncOnReturn = () => {
      if (document.visibilityState !== "visible" || syncing) return;
      syncing = true;
      void refreshEvmNetwork().catch(() => {}).finally(() => { syncing = false; });
    };
    document.addEventListener("visibilitychange", syncOnReturn);
    window.addEventListener("focus", syncOnReturn);
    return () => {
      document.removeEventListener("visibilitychange", syncOnReturn);
      window.removeEventListener("focus", syncOnReturn);
    };
  }, [evmConnector, isEvmConnected, refreshEvmNetwork]);

  // Load available assets inventory (EVM only for Circle route)
  const loadAssets = useCallback(async (signal?: AbortSignal) => {
    setLoadingAssets(true);
    setAssetError(false);
    try {
      const response = await fetch("/api/wallet/assets", { signal });
      if (!response.ok) throw new Error("Asset inventory unavailable");
      const payload = (await response.json()) as AssetResponse;
      if (!Array.isArray(payload.assets)) throw new Error("Invalid asset inventory");
      const evmOnly = payload.assets.filter((a) => a.network.family === "evm");
      const orderedAssets = [...evmOnly].sort(
        (left, right) => left.network.label.localeCompare(right.network.label) || left.symbol.localeCompare(right.symbol),
      );
      setAssets(orderedAssets);
    } catch {
      if (!signal?.aborted) setAssetError(true);
    } finally {
      if (!signal?.aborted) setLoadingAssets(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadAssets(controller.signal);
    return () => controller.abort();
  }, [loadAssets]);

  const loadCapabilities = useCallback(async (signal?: AbortSignal) => {
    setLoadingCapabilities(true);
    setCapabilityError("");
    try {
      const response = await fetch(`/api/pay/${encodeURIComponent(shareToken)}/capabilities`, { cache: "no-store", signal });
      if (!response.ok) throw new Error("Payment availability could not be checked. Retry checkout.");
      const payload = await response.json();
      if (signal?.aborted) return;
      const enabled = payload?.liveQuotesEnabled === true && payload?.liveExecutionEnabled === true;
      setLiveQuotesEnabled(enabled);
      if (!enabled) setCapabilityError("Live payments are temporarily unavailable. Retry checkout or contact the merchant.");
    } catch (error) {
      if (signal?.aborted) return;
      setLiveQuotesEnabled(false);
      setCapabilityError(error instanceof Error ? error.message : "Payment availability could not be checked. Retry checkout.");
    } finally {
      if (!signal?.aborted) setLoadingCapabilities(false);
    }
  }, [shareToken]);

  useEffect(() => {
    const controller = new AbortController();
    void loadCapabilities(controller.signal);
    return () => controller.abort();
  }, [loadCapabilities]);

  // Active wallet connection selection (EVM only)
  const activeConnection = useMemo(() => ({
    address: isEvmConnected && evmAddress ? evmAddress : null,
    network: isEvmConnected ? getEvmWalletNetwork(evmChainId) ?? null : null,
  }), [evmAddress, evmChainId, isEvmConnected]);

  // The payer chooses the source network. Wallet network detection only reports
  // whether the connected wallet is ready to use that choice.
  const effectiveNetwork = selectedSourceWalletNetwork;

  // Filter assets matching the effective network and selected symbol
  const availableAssetsOnNetwork = useMemo(
    () => assets.filter((asset) => asset.network.key === selectedSourceNetwork.key),
    [assets, selectedSourceNetwork.key],
  );

  // Only show assets actually listed on the payer-selected testnet.
  const distinctSymbols = useMemo(() => {
    const symbols = Array.from(new Set(availableAssetsOnNetwork.map((a) => a.symbol.toUpperCase())));
    return symbols.sort((a, b) => {
      const aIdx = POPULAR_SYMBOLS.indexOf(a as (typeof POPULAR_SYMBOLS)[number]);
      const bIdx = POPULAR_SYMBOLS.indexOf(b as (typeof POPULAR_SYMBOLS)[number]);
      if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
      if (aIdx !== -1) return -1;
      if (bIdx !== -1) return 1;
      return a.localeCompare(b);
    });
  }, [availableAssetsOnNetwork]);

  // Resolve the token on the payer-selected network, independently of the wallet's current chain.
  const selectedAsset = useMemo(() => {
    if (availableAssetsOnNetwork.length === 0) return null;
    const match = availableAssetsOnNetwork.find((a) => a.symbol.toUpperCase() === selectedSymbol.toUpperCase());
    return match ?? availableAssetsOnNetwork[0] ?? null;
  }, [availableAssetsOnNetwork, selectedSymbol]);

  const { data: sourceBalance, isPending: balancePending, isError: balanceError } = useReadContract({
    address: selectedAsset?.contractAddress as `0x${string}` | undefined,
    abi: parseAbi(["function balanceOf(address) view returns (uint256)"]),
    functionName: "balanceOf",
    args: evmAddress ? [evmAddress] : undefined,
    chainId: selectedSourceNetwork.chainId,
    query: { enabled: Boolean(isEvmConnected && evmAddress && selectedAsset?.contractAddress), refetchInterval: 15_000 },
  });
  const onExecutionStateChange = useCallback((locked: boolean) => {
    setExecutionBusy(locked);
    if (locked) setOptionsOpen(false);
  }, []);
  useEffect(() => { if (storedAttemptSettled) onSettled?.(); }, [storedAttemptSettled, onSettled]);
  useEffect(() => {
    if (!optionsOpen || executionBusy) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = optionsDialogRef.current;
    if (!dialog) return;
    const unlock = lockPayerDialogBackground(dialog);
    dialog.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOptionsOpen(false);
      trapPayerDialogFocus(event, dialog);
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      unlock();
      if (previous && !previous.closest("[inert]")) previous.focus();
    };
  }, [optionsOpen, executionBusy]);

  async function handleSwitchToNetwork(targetChainId: number) {
    if (executionBusy) return;
    setSwitchError("");
    try {
      await switchNetwork(targetChainId);
    } catch (error) {
      setSwitchError(error instanceof Error ? error.message : "The wallet could not change networks. Retry in your wallet.");
    }
  }

  const selectedWalletMatches = Boolean(
    selectedAsset && activeConnection.address && activeConnection.network?.key === selectedAsset.network.key,
  );

  const preparation = useMemo(() => {
    if (!payable || !selectedAsset || !selectedWalletMatches || !activeConnection.address) return null;
    return {
      invoiceReference: invoiceNumber,
      walletAddress: activeConnection.address,
      sourceNetwork: selectedAsset.network.key,
      sourceAsset: selectedAsset.assetId,
      requestedAmountMinor: amountMinor,
      requestedCurrency: currency,
    };
  }, [amountMinor, currency, invoiceNumber, payable, selectedAsset, activeConnection.address, selectedWalletMatches]);

  // Mock simulation methods (preserved only under internal feature gate)
  async function createMockQuote() {
    if (!selectedAsset || !allowSimulation) return;
    setBusy(true);
    setFlowError("");
    try {
      const response = await fetch(`/api/pay/${encodeURIComponent(shareToken)}/mock-attempt`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          idempotencyKey: createIdempotencyKey(),
          sourceAssetId: selectedAsset.assetId,
          sourceNetwork: selectedAsset.network.key,
        }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.attempt) throw new Error("A simulated attempt could not be created.");
      setAttempt(payload.attempt);
    } catch (error) {
      setFlowError(error instanceof Error ? error.message : "The simulation is unavailable.");
    } finally {
      setBusy(false);
    }
  }

  async function advanceMock(mockStatus: string) {
    if (!attempt || !allowSimulation) return;
    setBusy(true);
    setFlowError("");
    try {
      const response = await fetch(`/api/pay/${encodeURIComponent(shareToken)}/mock-attempt/${attempt.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: mockStatus }),
      });
      const payload = await response.json();
      if (!response.ok || !payload.attempt) throw new Error("The simulated status transition was rejected.");
      setAttempt(payload.attempt);
    } catch (error) {
      setFlowError(error instanceof Error ? error.message : "The simulation is unavailable.");
    } finally {
      setBusy(false);
    }
  }

  const canRunLiveFlow = payable && !storedAttemptSettled && Boolean(storedAttemptId || executionBusy || (
    liveQuotesEnabled && activeMode === "live" && activeConnection.address && selectedAsset && selectedWalletMatches
  ));
  useEffect(() => {
    if (!autoOpen || loadingCapabilities || loadingAssets) return;
    if (canRunLiveFlow) {
      setOptionsOpen(false);
      return;
    }
    setOptionsOpen(true);
  }, [autoOpen, canRunLiveFlow, loadingAssets, loadingCapabilities]);
  useEffect(() => {
    if (canRunLiveFlow) {
      setOptionsOpen(false);
      setReviewRequest((request) => request + 1);
    }
  }, [canRunLiveFlow]);

  if (storedAttemptSettled) return null;

  const mockStage = attempt?.status ?? "idle";

  const dockDetails = <>
    <div className="receipt-wallet-row">
      <div className="w"><span className="ad" title={evmAddress}>{evmAddress && isEvmConnected ? shortenHex(evmAddress, { prefix: 6, suffix: 4 }) : "Not connected"}</span></div>
      <button className="tg" type="button" disabled={executionBusy} onClick={() => {
        if (executionBusy) return;
        if (isEvmConnected) void disconnectAsync().catch(() => setFlowError("The wallet could not be disconnected. Try again in your wallet."));
        else setOptionsOpen(true);
      }}>{isEvmConnected ? "Disconnect" : "Connect"}</button>
      <button className="net" type="button" disabled={executionBusy} onClick={() => { if (!executionBusy) setOptionsOpen(true); }} aria-label="Choose payment network"><i />{selectedSourceNetwork.label}</button>
    </div>
    <div className="receipt-wallet-balance"><small>Available balance</small><span className="bal">{!isEvmConnected ? "—" : balanceError ? "Unavailable" : balancePending || typeof sourceBalance !== "bigint" ? "Loading…" : Number(formatUnits(sourceBalance, selectedAsset?.decimals ?? 6)).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ` ${selectedAsset?.symbol ?? "USDC"}`}</span></div>
  </>;
  return <>
    {canRunLiveFlow ? <LivePaymentFlow
      reviewRequest={reviewRequest} optionsOpen={optionsOpen}
      shareToken={shareToken} invoiceNumber={invoiceNumber} amountMinor={amountMinor} currency={currency}
      destinationNetwork={selectedDestinationNetwork} selectedAsset={selectedAsset} activeAddress={activeConnection.address} dockDetails={dockDetails}
      onExecutionStateChange={onExecutionStateChange}
      onPaymentSuccess={(receipts) => {
        if (Array.isArray(receipts) && receipts.length > 0) setStoredReceipts(receipts as ReceiptInfo[]);
        setStoredAttemptSettled(true);
        router.refresh();
      }}
    /> : <section hidden={optionsOpen} className={`dock receipt-wallet-dock${isEvmConnected ? "" : " off"}`} aria-label="Payment console">
      {dockDetails}
      <button className="cta" type="button" disabled={!payable} onClick={() => setOptionsOpen(true)}><PayerIcon name="lock" /><span>{!isEvmConnected ? "Pay now" : isUnsupportedEvmNetwork ? "Switch network to pay" : "Review checkout"}</span></button>
    </section>}
    {flowError && !optionsOpen && <p role="alert" className="wallet-error">{flowError}</p>}
    <div className="ov" hidden={!optionsOpen || executionBusy} onClick={(event) => { if (event.target === event.currentTarget) setOptionsOpen(false); }}>
      <div className="md payer-checkout-options" role="dialog" aria-modal="true" aria-labelledby="invoice-wallet-title" tabIndex={-1} ref={optionsDialogRef}>
        <button className="tg" type="button" onClick={() => setOptionsOpen(false)} aria-label="Close wallet options">Close</button>
        <section className="invoice-wallet-checkout" aria-labelledby="invoice-wallet-title">
      <div className="wallet-section-heading">
        <div>
          <p className="wallet-eyebrow">CHECKOUT</p>
          <h2 id="invoice-wallet-title">Pay with crypto</h2>
        </div>
        <span className="wallet-phase-label">
          {liveQuotesEnabled ? "Available payment route" : "Checkout"}
        </span>
      </div>

      {!payable ? (
        <p className="wallet-blocked" role="status">
          {status === "paid"
            ? "This invoice is already paid."
            : status === "cancelled"
              ? "This invoice was cancelled and cannot enter payment setup."
              : "This invoice is not available for payment setup."}
        </p>
      ) : (
        <>
          {loadingCapabilities && <p role="status">Checking payment availability…</p>}
          {capabilityError && <div className="wallet-asset-error" role="alert">
            <p>{capabilityError}</p>
            <button type="button" className="wallet-primary-button" disabled={loadingCapabilities} onClick={() => void loadCapabilities()}>Retry checkout</button>
          </div>}
          {/* 1. ASSET-FIRST SELECTION BAR */}
          <div className="wallet-asset-control">
            <div className="asset-selection-header">
              <label htmlFor="payerDestinationNetwork">Send to network</label>
            </div>
            <select
              id="payerDestinationNetwork"
              disabled={executionBusy || destinationNetworks.length <= 1}
              value={selectedDestinationNetwork}
              onChange={(event) => {
                setSelectedDestinationNetwork(event.target.value);
                setAttempt(null);
                setFlowError("");
              }}
              className="nodus-input font-medium"
              aria-label="Choose the invoice receiving network"
            >
              {circleTestnetUsdcNetworks.filter((network) => destinationNetworks.includes(network.key)).map((network) => (
                <option key={network.key} value={network.key}>{network.label}</option>
              ))}
            </select>
            <p className="wallet-description">The merchant accepts this invoice on the selected network. Funds are sent to their wallet address there.</p>

            <div className="asset-selection-header">
              <label htmlFor="payerSourceNetwork">Pay from network</label>
              {effectiveNetwork && <span className="network-pill">{effectiveNetwork.label}</span>}
            </div>
            <select
              id="payerSourceNetwork"
              disabled={executionBusy}
              value={selectedSourceNetwork.key}
              onChange={(event) => {
                setSourceNetworkManuallySelected(true);
                setSelectedSourceNetworkKey(event.target.value);
                setAttempt(null);
                setFlowError("");
              }}
              className="nodus-input font-medium"
              aria-label="Choose the network to pay from"
            >
              {circleTestnetUsdcNetworks.map((network) => (
                <option key={network.key} value={network.key}>{network.label}</option>
              ))}
            </select>
            <p className="wallet-description">
              Choose the network your payment token is on. Your wallet must be connected to the same network before you can pay.
            </p>

            <div className="asset-selection-header">
              <label>Select payment token</label>
              {effectiveNetwork && (
                <span className="network-pill" title={`Detected network: ${effectiveNetwork.label}`}>
                  ● {effectiveNetwork.label}
                </span>
              )}
            </div>

            {loadingAssets ? (
              <p className="wallet-description" role="status">
                Loading supported payment tokens…
              </p>
            ) : assetError ? (
              <div className="wallet-asset-error" role="alert">
                <p>Supported assets are temporarily unavailable.</p>
                <button type="button" className="wallet-text-button" onClick={() => void loadAssets()}>
                  Try again
                </button>
              </div>
            ) : distinctSymbols.length > 0 ? (
              <div className="asset-choice-group" role="radiogroup" aria-label="Choose token">
                {distinctSymbols.map((symbol) => {
                  const isSelected = selectedSymbol.toUpperCase() === symbol;
                  return (
                    <button
                      key={symbol}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      disabled={executionBusy}
                      className={`asset-choice-pill ${isSelected ? "is-selected" : ""}`}
                      onClick={() => {
                        setSelectedSymbol(symbol);
                        setAttempt(null);
                      }}
                    >
                      <span className="asset-symbol">{symbol}</span>
                      {symbol === "USDC" && <span className="asset-tag">RECOMMENDED</span>}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="wallet-description">No compatible payment tokens are currently listed for this route.</p>
            )}

            {selectedAsset && (
              <p className="wallet-asset-detail">
                Payment token: <strong>{selectedAsset.symbol}</strong> on <strong>{selectedAsset.network.label}</strong>
              </p>
            )}
          </div>

          {/* The payer can choose a supported testnet and switch the wallet to match. */}
          {isUnsupportedEvmNetwork && (
            <div className="wallet-switch-alert" role="alert">
              <div>
                <p className="wallet-eyebrow" style={{ color: "#8c2f22" }}>
                  {detectedEvmNetwork ? "SWITCH TO SELECTED NETWORK" : "UNSUPPORTED NETWORK DETECTED"}
                </p>
                <p className="wallet-inline-status" style={{ color: "#54211b" }}>
                  You selected {selectedSourceNetwork.label}. Switch your wallet to that network to continue, or choose another network above.
                </p>
              </div>
              <button
                type="button"
                className="wallet-primary-button"
                disabled={isSwitchingChain}
                onClick={() => void handleSwitchToNetwork(selectedSourceNetwork.chainId)}
              >
                {isSwitchingChain ? "Requesting network change…" : `Switch to ${selectedSourceNetwork.label}`}
              </button>
              <button
                type="button"
                className="wallet-text-button"
                onClick={() => void refreshEvmNetwork().catch(() => setSwitchError("Could not refresh the wallet network. Reconnect your wallet and try again."))}
              >
                Refresh wallet network
              </button>
              {switchError && <p className="wallet-error" role="alert">{switchError}</p>}
            </div>
          )}

          {/* 3. CONNECT AN EXISTING EVM WALLET */}
          <div className="wallet-card-grid" style={{ gridTemplateColumns: "1fr" }}>
            <EvmWalletCard selectedChainId={selectedSourceNetwork.chainId} />
          </div>

          {/* 4. PROGRESSIVE DISCLOSURE: MANUAL NETWORK SWITCHING / ADVANCED */}
          {isEvmConnected && detectedEvmNetwork && (
            <div className="network-disclosure-wrap">
              <button
                type="button"
                className="network-disclosure-toggle"
                aria-expanded={showAdvancedNetworks}
                onClick={() => setShowAdvancedNetworks((open) => !open)}
              >
                <span>{showAdvancedNetworks ? "▾" : "▸"} Want to pay from a different network?</span>
              </button>

              {showAdvancedNetworks && (
                <div className="network-disclosure-panel">
                  <p className="wallet-description">
                    Choose a payer network above, then switch the connected wallet to match it.
                  </p>
                  <div className="network-switch-pills">
                    {circleTestnetUsdcNetworks.map((network) => {
                      const isCurrent = detectedEvmNetwork.chainId === network.chainId;
                      return (
                        <button
                          key={network.key}
                          type="button"
                          className={`network-switch-pill ${network.key === selectedSourceNetwork.key ? "is-active" : ""}`}
                          disabled={isSwitchingChain}
                          onClick={() => {
                            setSourceNetworkManuallySelected(true);
                            setSelectedSourceNetworkKey(network.key);
                            setAttempt(null);
                            void handleSwitchToNetwork(network.chainId);
                          }}
                        >
                          <span>{network.label}</span>
                          {isCurrent && <span className="current-badge">ACTIVE</span>}
                        </button>
                      );
                    })}
                  </div>
                  {switchError && <p className="wallet-error" role="alert">{switchError}</p>}
                </div>
              )}
            </div>
          )}

          {/* 5. INTERNAL SIMULATION TOGGLE (ONLY WHEN PERMITTED BY DEV FEATURE GATE) */}
          {allowSimulation && liveQuotesEnabled && (
            <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem" }}>
              <button
                type="button"
                className={`asset-choice-pill ${activeMode === "live" ? "is-selected" : ""}`}
                onClick={() => setActiveMode("live")}
              >
                Live Route Execution
              </button>
              <button
                type="button"
                className={`asset-choice-pill ${activeMode === "mock" ? "is-selected" : ""}`}
                onClick={() => setActiveMode("mock")}
              >
                Simulated Demonstration (Dev Only)
              </button>
            </div>
          )}

          {/* 6. SETTLED STATE FROM AUTHORITATIVE SERVER STATUS */}
          {storedAttemptSettled && (
            <div className="wallet-preparation" aria-live="polite">
              <p className="wallet-eyebrow">PAYMENT CONFIRMED</p>
              <h3>Payment complete</h3>
              <div style={{ marginTop: "0.75rem", padding: "0.75rem", background: "#f5f5f5", borderRadius: "6px", border: "1px solid #e5e5e5" }}>
                <p style={{ margin: 0, fontWeight: 600, color: "#171717", fontSize: "0.875rem" }}>
                  ✓ Official Receipt Issued: #{storedReceipts[0]?.receipt_number ?? "Confirmed"}
                </p>
                <p style={{ margin: "0.25rem 0 0 0", color: "#525252", fontSize: "0.75rem" }}>
                  Payment verification is complete.
                </p>
              </div>
              <p className="wallet-description" style={{ marginTop: "0.75rem" }}>
                This invoice has been verified as settled. No further payment action is needed.
              </p>
            </div>
          )}

          {/* 7. LIVE ROUTE EXECUTION OR VERIFICATION RESTORATION (NO MOCK DEMO ON REFRESH) */}
          {!storedAttemptSettled && allowSimulation && activeMode === "mock" ? (
            /* DEV-ONLY SIMULATED DEMONSTRATION */
            <div className="wallet-preparation" aria-live="polite">
              <p className="wallet-eyebrow">INTERNAL SIMULATION (DEV ONLY)</p>
              <h3>
                {mockStage === "idle"
                  ? preparation
                    ? "Payment details ready"
                    : "Connect your wallet to continue"
                  : mockStage === "MOCK_QUOTE_READY"
                    ? "Simulated quote ready"
                    : mockStage === "PENDING_DEPOSIT"
                      ? "Simulated customer confirmation"
                      : mockStage === "KNOWN_DEPOSIT_TX"
                        ? "Simulated deposit submitted"
                        : mockStage === "PROCESSING"
                          ? "Simulated payment processing"
                          : `Simulated ${mockStage.toLowerCase().replaceAll("_", " ")}`}
              </h3>
              <dl>
                <div>
                  <dt>Invoice reference</dt>
                  <dd>{invoiceNumber}</dd>
                </div>
                <div>
                  <dt>Invoice amount</dt>
                  <dd>{formatMoney(amountMinor, currency)}</dd>
                </div>
                <div>
                  <dt>Selected token</dt>
                  <dd>{selectedAsset ? `${selectedAsset.symbol} on ${selectedAsset.network.label}` : "Choose a supported asset"}</dd>
                </div>
                <div>
                  <dt>Wallet address</dt>
                  <dd>
                    {activeConnection.address ? (
                      <span title={activeConnection.address}>{shortenHex(activeConnection.address, { prefix: 10, suffix: 6 })}</span>
                    ) : (
                      "Not connected"
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Receiving network</dt>
                  <dd>{currency} on {formatNetworkLabel(selectedDestinationNetwork ?? null)}</dd>
                </div>
                {recipientAddress && (
                  <div>
                    <dt>Payee address</dt>
                    <dd>
                      <span title={recipientAddress}>{shortenHex(recipientAddress, { prefix: 10, suffix: 6 })}</span>
                    </dd>
                  </div>
                )}
              </dl>
              <p className="wallet-notice">
                Internal test simulation only. This demonstration does not request transaction signatures, move funds, or mark the invoice paid.
              </p>
              {mockStage === "idle" && (
                <button
                  type="button"
                  className="wallet-primary-button"
                  disabled={!selectedAsset || busy || !activeConnection.address}
                  onClick={() => void createMockQuote()}
                >
                  {busy ? "Creating simulation…" : "Generate simulated quote"}
                </button>
              )}
              {mockStage === "MOCK_QUOTE_READY" && (
                <div>
                  <button type="button" className="wallet-primary-button" disabled={busy} onClick={() => void advanceMock("PENDING_DEPOSIT")}>
                    Confirm simulated quote
                  </button>
                  <button type="button" className="wallet-secondary-button" disabled={busy} onClick={() => void advanceMock("QUOTE_EXPIRED")}>
                    Simulate quote expiry
                  </button>
                </div>
              )}
              {mockStage === "PENDING_DEPOSIT" && (
                <div>
                  <button type="button" className="wallet-primary-button" disabled={busy} onClick={() => void advanceMock("KNOWN_DEPOSIT_TX")}>
                    Simulate deposit submitted
                  </button>
                  <button type="button" className="wallet-secondary-button" disabled={busy} onClick={() => void advanceMock("FAILED")}>
                    Simulate failure
                  </button>
                </div>
              )}
              {mockStage === "KNOWN_DEPOSIT_TX" && (
                <div>
                  <button type="button" className="wallet-primary-button" disabled={busy} onClick={() => void advanceMock("PROCESSING")}>
                    Simulate processing
                  </button>
                  <button type="button" className="wallet-secondary-button" disabled={busy} onClick={() => void advanceMock("INCOMPLETE_DEPOSIT")}>
                    Simulate incomplete deposit
                  </button>
                </div>
              )}
              {mockStage === "PROCESSING" && (
                <div>
                  <button type="button" className="wallet-primary-button" disabled={busy} onClick={() => void advanceMock("SUCCESS")}>
                    Simulate success
                  </button>
                  <button type="button" className="wallet-secondary-button" disabled={busy} onClick={() => void advanceMock("REFUNDED")}>
                    Simulate refund
                  </button>
                </div>
              )}
              {mockTerminalMessages[mockStage] && (
                <p className="wallet-description" role="status">
                  {mockTerminalMessages[mockStage]}
                </p>
              )}
              {flowError && (
                <p className="wallet-error" role="alert">
                  {flowError}
                </p>
              )}
            </div>
          ) : canRunLiveFlow ? (
            <button type="button" className="wallet-primary-button" onClick={() => { setOptionsOpen(false); setReviewRequest((request) => request + 1); }}>Review payment</button>
          ) : !storedAttemptSettled && (
            /* DEFAULT CUSTOMER CHECKOUT PREPARATION (NO WALLET YET) */
            <div className="wallet-preparation" aria-live="polite">
              <p className="wallet-eyebrow">CHECKOUT PREPARATION</p>
              <h3>{!isEvmConnected ? "Connect your wallet to pay" : isUnsupportedEvmNetwork ? "Switch your wallet network to continue" : "Preparing your payment"}</h3>
              <dl>
                <div>
                  <dt>Invoice reference</dt>
                  <dd>{invoiceNumber}</dd>
                </div>
                <div>
                  <dt>Invoice amount</dt>
                  <dd>{formatMoney(amountMinor, currency)}</dd>
                </div>
                <div>
                  <dt>Payment token</dt>
                  <dd>{selectedAsset ? `${selectedAsset.symbol} on ${selectedAsset.network.label}` : `${currency} on ${DEFAULT_RECOMMENDED_CHAIN_NAME}`}</dd>
                </div>
                <div>
                  <dt>Destination network</dt>
                  <dd>{formatNetworkLabel(destinationNetwork ?? null)}</dd>
                </div>
                {recipientAddress && (
                  <div>
                    <dt>Merchant recipient</dt>
                    <dd>
                      <span title={recipientAddress}>{shortenHex(recipientAddress, { prefix: 10, suffix: 6 })}</span>
                    </dd>
                  </div>
                )}
              </dl>
              <p className="wallet-description" style={{ marginTop: "1rem" }}>
                {!isEvmConnected ? "Connect your wallet to review the payment and approve it securely." : "Review your selected network and token above. Resolve any availability errors to continue."}
              </p>
            </div>
          )}
        </>
      )}
        </section>
      </div>
    </div>
  </>;
}

export function InvoiceWalletCheckout(props: InvoiceWalletCheckoutProps) {
  return (
    <WalletProviders>
      <InvoiceWalletCheckoutContent {...props} />
    </WalletProviders>
  );
}
