"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import InvoicePrintButton from "@/components/invoice-print-button";
import { CustomerFeedback } from "@/components/invoice-feedback";
import { MerchantIcon } from "@/components/merchant-icon";
import { MerchantInvoiceSummary } from "@/components/merchant-invoice-summary";
import { MerchantReceiptHistory } from "@/components/merchant-receipt-history";
import { formatBaseUnits, formatUtcDate } from "@/lib/invoices";
import { evmWalletChains, getWalletNetwork, shortenHex } from "@/lib/wallet/networks";

export type PaidInvoiceProps = {
  invoice: {
    id: string;
    invoice_number: string;
    amount_minor: number;
    currency: string;
    issue_date: string;
    due_date?: string | null;
    created_at: string;
    updated_at: string;
    customer_name?: string | null;
    customer_email?: string | null;
    customer_company?: string | null;
    customer_phone?: string | null;
    customer_address?: string | null;
    description?: string | null;
    line_items?: unknown;
    subtotal_minor?: number | null;
    tax_rate_bps?: number | null;
    discount_minor?: number | null;
    seller_snapshot?: unknown;
    invoice_footer?: string | null;
  };
  seller: {
    business_name: string;
    logo_url?: string | null;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
    website?: string | null;
    tax_id?: string | null;
    invoice_footer?: string | null;
    receiving_address?: string | null;
  };
  primaryReceipt?: {
    id: string;
    receipt_number: string;
    issued_at: string;
    payment_attempt_id?: string | null;
    payment_settlement_id?: string | null;
  } | null;
  primarySettlement?: {
    id: string;
    payment_attempt_id: string;
    outcome: string;
    destination_asset_id: string | null;
    destination_network: string | null;
    recipient_address: string | null;
    received_amount_base_units: string | null;
    received_asset_decimals: number | null;
    destination_tx_hashes: unknown;
    evidence: unknown;
    created_at: string;
  } | null;
  primaryAttempt?: {
    id: string;
    source_asset_id: string;
    source_network: string;
    destination_asset_id: string;
    destination_network: string;
    transaction_hash: string | null;
    requested_amount: string | null;
    expected_received_amount: string | null;
    deposit_address: string | null;
    mode: string;
    status: string;
    quote_snapshot?: unknown;
    created_at: string;
    updated_at: string;
  } | null;
  receipts?: Array<{
    id: string;
    receipt_number: string;
    issued_at: string;
    payment_attempt_id: string;
    payment_settlement_id: string;
  }> | null;
  settlements?: Array<{
    id: string;
    payment_attempt_id: string;
    outcome: string;
    destination_asset_id: string | null;
    destination_network: string | null;
    received_amount_base_units: string | null;
    received_asset_decimals: number | null;
    destination_tx_hashes: unknown;
  }> | null;
};

function dateTime(value?: string | null) {
  if (!value) return "Unavailable";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unavailable";
  return `${date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" })} · ${date.toLocaleTimeString("en-GB", { timeZone: "UTC" })} UTC`;
}
function explorer(network: string | null | undefined, kind: "tx" | "address", value: string) {
  const known = network ? getWalletNetwork(network) : null;
  const base = evmWalletChains.find(chain => chain.id === known?.chainId)?.blockExplorers?.default.url;
  return base ? `${base.replace(/\/$/, "")}/${kind}/${value}` : null;
}
function escrowContract(evidence: unknown) {
  const record = evidence && typeof evidence === "object" && !Array.isArray(evidence) ? evidence as Record<string, unknown> : {};
  for (const value of [record.escrow_contract, record.escrowContract, record.escrow_contract_address, record.escrowContractAddress, process.env.NEXT_PUBLIC_ESCROW_CONTRACT_ADDRESS]) {
    if (typeof value === "string" && /^0x[\da-fA-F]{40}$/.test(value)) return value;
  }
  return null;
}

export function MerchantPaidSurface({ invoice, seller, primaryReceipt, primarySettlement, primaryAttempt, receipts, settlements }: PaidInvoiceProps) {
  const [copiedKey, setCopiedKey] = useState("");
  const [notice, setNotice] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const network = primarySettlement?.destination_network ?? primaryAttempt?.destination_network ?? null;
  const networkName = network ? getWalletNetwork(network)?.label ?? network : "Unavailable";
  const hashes = Array.isArray(primarySettlement?.destination_tx_hashes) ? primarySettlement.destination_tx_hashes.filter((value): value is string => typeof value === "string" && /^0x[\da-fA-F]{64}$/.test(value)) : [];
  const contract = escrowContract(primarySettlement?.evidence);
  const paidAt = primarySettlement?.created_at ?? primaryReceipt?.issued_at;
  const verified = primarySettlement?.outcome === "VERIFIED" || primarySettlement?.outcome === "OVERPAID";
  const asset = primarySettlement?.destination_asset_id?.split(":").pop()?.toUpperCase() ?? "USDC";
  const proof = primarySettlement?.evidence && typeof primarySettlement.evidence === "object" && !Array.isArray(primarySettlement.evidence) ? primarySettlement.evidence as Record<string, unknown> : {};
  const destinationProof = proof.destinationProof && typeof proof.destinationProof === "object" && !Array.isArray(proof.destinationProof) ? proof.destinationProof as Record<string, unknown> : {};
  const sourceProof = proof.sourceProof && typeof proof.sourceProof === "object" && !Array.isArray(proof.sourceProof) ? proof.sourceProof as Record<string, unknown> : {};
  const payer = typeof destinationProof.payer === "string" ? destinationProof.payer : typeof sourceProof.payer === "string" ? sourceProof.payer : typeof proof.payer === "string" ? proof.payer : null;
  async function copy(value: string, key: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key); setNotice("Copied to clipboard.");
    } catch { setNotice("Copy is blocked here. Select the value and copy it manually."); }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { setCopiedKey(""); setNotice(""); }, 2600);
  }
  function valueActions(value: string, key: string, kind?: "tx" | "address", networkOverride?: string | null) {
    const href = kind ? explorer(networkOverride ?? network, kind, value) : null;
    return <span className="ac"><button className={`ib${copiedKey === key ? " ok" : ""}`} type="button" onClick={() => void copy(value, key)} aria-label={`Copy ${key}`} title="Copy"><MerchantIcon name={copiedKey === key ? "check" : "copy"} /></button>
      {href && <a className="ib" href={href} target="_blank" rel="noopener noreferrer" aria-label={`View ${key} on explorer`} title={(networkOverride ?? network) === "arbitrum-sepolia" ? "View on Arbiscan" : "View on explorer"}><MerchantIcon name="ext" /></a>}</span>;
  }
  return <div className="merchant-design" data-state="paid"><main className="page">
    <div className="nav"><Link className="back" href="/dashboard/invoices"><MerchantIcon name="back" />Back to invoices</Link></div>
    <section className="card hd"><div><h1><span className="n">#{invoice.invoice_number}</span><span className="st p" data-s="paid"><i />Paid</span></h1>
      <p className="sub" data-s="paid">Issued {formatUtcDate(invoice.issue_date)} · Settled {paidAt ? formatUtcDate(paidAt) : "Unavailable"} · {verified ? "Funds released to your wallet" : "Receipt data may still be loading"}</p></div>
      <div className="acts"><InvoicePrintButton className="btn"><MerchantIcon name="print" />Print / Save PDF</InvoicePrintButton></div>
    </section>
    <section className="card amt"><div><p className="lab" data-s="paid">Amount received</p><div className="big">{formatBaseUnits(primarySettlement?.received_amount_base_units, primarySettlement?.received_asset_decimals, { minFractionDigits: 2, groupThousands: true, prefix: "$" })}<small>{asset}</small></div></div><span className="net"><i />{networkName}</span></section>
    <section className="ban" data-s="paid" role="status"><span className="c"><MerchantIcon name="check" style={{ width: 18, height: 18, strokeWidth: 2.2 }} /></span><div><b>{verified ? "Payment Verified On-Chain" : "Payment receipt unavailable"}</b><span>{verified ? `Destination settlement independently confirmed on ${networkName}. Funds are in your receiving wallet.` : "Paid status is recorded only after verified settlement. Receipt data may still be loading."}</span></div></section>
    <section className="card" data-s="paid"><h2 style={{ margin: "0 0 14px", fontSize: 18, fontWeight: 700 }}>On-chain settlement verification</h2><dl className="kv">
      <div><dt>Receipt number</dt><dd>{primaryReceipt?.receipt_number ? `#${primaryReceipt.receipt_number}` : "Unavailable"}</dd>{primaryReceipt?.receipt_number ? valueActions(primaryReceipt.receipt_number, "receipt number") : <span />}</div>
      <div><dt>Settlement timestamp</dt><dd>{dateTime(paidAt)}</dd><span /></div>
      {payer && <div><dt>Paid from wallet</dt><dd title={payer}>{shortenHex(payer, { prefix: 6, suffix: 4, minLength: 16, ellipsis: "..." })}</dd>{valueActions(payer, "payer wallet address", "address", primaryAttempt?.source_network ?? network)}</div>}
      {hashes.length ? hashes.map((hash, index) => <div key={hash}><dt>Destination transaction hash{index > 0 ? ` ${index + 1}` : ""}</dt><dd>{shortenHex(hash, { prefix: 6, suffix: 4, minLength: 16, ellipsis: "..." })}</dd>{valueActions(hash, "transaction hash", "tx")}</div>) : <div><dt>Destination transaction hash</dt><dd>Unavailable</dd><span /></div>}
      {contract && <div><dt>Escrow smart contract</dt><dd>{shortenHex(contract, { prefix: 6, suffix: 4, minLength: 16, ellipsis: "..." })}</dd>{valueActions(contract, "contract address", "address")}</div>}
    </dl></section>
    <CustomerFeedback invoiceId={invoice.id} customerName={invoice.customer_name} />
    <MerchantInvoiceSummary invoice={invoice} seller={{ ...seller, receiving_address: primarySettlement?.recipient_address ?? seller.receiving_address }} paid />

    {receipts && receipts.length > 1 && <MerchantReceiptHistory receipts={receipts} settlements={settlements} title="All payment receipts" />}
  </main><div className={`toast${notice ? " on" : ""}`} role="status" aria-live="polite">{notice}</div></div>;
}
