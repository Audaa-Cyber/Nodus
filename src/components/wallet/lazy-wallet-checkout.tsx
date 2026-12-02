"use client";

import dynamic from "next/dynamic";

export const LazyInvoiceWalletCheckout = dynamic(
  () =>
    import("./invoice-wallet-checkout").then(
      (mod) => mod.InvoiceWalletCheckout
    ),
  {
    ssr: false,
    loading: () => (
      <button className="receipt-action-button receipt-pay-button" type="button" disabled aria-busy="true">
        Loading checkout…
      </button>
    ),
  }
);

