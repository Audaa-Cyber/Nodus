import Image from "next/image";
import type { LineItem } from "./payment-success-card";

export type PayerInvoiceSheetProps = {
  invoiceNumber: string;
  status: string;
  businessName: string;
  logoUrl?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  taxId?: string | null;
  customerName?: string | null;
  customerCompany?: string | null;
  customerEmail?: string | null;
  customerPhone?: string | null;
  customerAddress?: string | null;
  amount: string;
  currency?: string;
  subtotal: string;
  tax: string;
  taxPercent: string;
  discount: string;
  discountMinor?: number | null;
  issueDate: string;
  dueDate: string;
  network: string;
  recipient: string;
  signature?: string | null;
  signatureTitle?: string | null;
  items: Array<LineItem & { note?: string; price: string; total: string }>;
};

export function PayerInvoiceSheet(invoice: PayerInvoiceSheetProps) {
  const available = (value?: string | null) => value && value !== "—" ? value : "Unavailable";
  return <article className="receipt-sheet" aria-label={`Invoice from ${invoice.businessName}`}>
    <header className="receipt-header">
      <div className="receipt-company">{available(invoice.businessName)}<span>INVOICE · {invoice.invoiceNumber}</span></div>
      <div className="receipt-logo">{invoice.logoUrl
        ? <Image src={invoice.logoUrl} alt="" width={34} height={34} unoptimized />
        : <span aria-hidden="true">{invoice.businessName.charAt(0)}</span>}</div>
    </header>
    <div className="receipt-meta">DATE ISSUED: <strong>{available(invoice.issueDate)}</strong></div>
    <div className="receipt-meta">DATE DUE: <strong>{available(invoice.dueDate)}</strong></div>
    <div className="receipt-meta">CLIENT: <strong>{available(invoice.customerName || invoice.customerCompany)}</strong></div>
    {invoice.customerEmail && <div className="receipt-contact">{invoice.customerEmail}</div>}
    {invoice.customerPhone && <div className="receipt-contact">{invoice.customerPhone}</div>}
    {invoice.customerAddress && <div className="receipt-contact">{invoice.customerAddress}</div>}
    <div className="amount-big">{invoice.amount}</div>
    <div className="status-row"><span className="status-pill">{invoice.status.toUpperCase()}</span><span>{invoice.currency ?? "USDC"}</span></div>
    <div className="receipt-items" role="list" aria-label="Invoice items">
      {invoice.items.map((item, index) => <div className="receipt-item" role="listitem" key={index}>
        <div><span className="receipt-qty">{item.quantity} × </span>{item.description}{item.note && <small>{item.note}</small>}</div>
        <span className="receipt-price">{item.total}</span>
      </div>)}
    </div>
    <hr className="receipt-divider" />
    <div className="receipt-totals">
      <div><span>Subtotal</span><span>{invoice.subtotal}</span></div>
      <div className="receipt-discount"><span>Discount</span><span>{(invoice.discountMinor ?? 0) > 0 ? "−" : ""}{invoice.discount}</span></div>
      <div><span>Tax ({invoice.taxPercent}%)</span><span>{invoice.tax}</span></div>
      <div className="receipt-grand"><span>GRAND TOTAL</span><span>{invoice.amount}</span></div>
    </div>
    <hr className="receipt-divider" />
    <dl className="receipt-payment-details">
      <div><dt>Network</dt><dd>{available(invoice.network)}</dd></div>
      <div><dt>Payee address</dt><dd>{available(invoice.recipient)}</dd></div>
    </dl>
    <footer>
      <div className="receipt-contact">{[invoice.email, invoice.phone, invoice.address].filter(Boolean).join(" · ")}</div>
      {invoice.taxId && <div className="receipt-contact">Tax ID / EIN: {invoice.taxId}</div>}
      <p className="receipt-thanks">Thank you for your business</p>
      <div className="receipt-barcode"><div className="barcode-bars" aria-hidden="true" /><span className="barcode-text">{invoice.invoiceNumber}</span></div>
    </footer>
  </article>;
}
