import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadTypeScript } from "./load-typescript.mjs";
import { createHookHarness } from "./hook-harness.mjs";

const successCardSource = await readFile(new URL("../src/components/payment-success-card.tsx", import.meta.url), "utf8");

test("Receipt renders the locked scroll surface instead of the former receipt card", () => {
  const { PaymentSuccessCard } = loadTypeScript("src/components/payment-success-card.tsx", {
    "@/components/invoice-feedback": { InvoiceRating: () => null },
  });
  const html = renderToStaticMarkup(React.createElement(PaymentSuccessCard, { invoiceNumber: "REAL-42", amountMinor: 12000, currency: "USD", businessName: "Actual Merchant" }));
  for (const required of ["scroll-design", 'class="stage"', 'class="scroll"', 'data-state="closed"', 'class="paper"', 'class="sheet"', 'class="spindle"', 'class="fin t"', 'class="fin b"', "Thank You!", "PAYMENT VERIFIED", "Business details", "Download Official Receipt (PDF)", "Roll Back Up"]) {
    assert.ok(html.includes(required), `Missing receipt structure: ${required}`);
  }
  assert.match(html, /Actual Merchant/);
  assert.doesNotMatch(html, /Acme Design Labs|INV-2026-8894|0x7be3a1/);
});

test("Receipt only offers an official PDF after a successful PDF response", () => {
  assert.match(successCardSource, /\/api\/pay\/\$\{encodeURIComponent\(shareToken\)\}\/receipt/);
  assert.match(successCardSource, /response\.ok/);
  assert.match(successCardSource, /application\/pdf/);
  assert.match(successCardSource, /URL\.revokeObjectURL/);
});

test("Public paid invoice refresh marks the receipt paid and excludes checkout", async () => {
  const invoice = { link_status: "active", business_name: "Merchant", invoice_number: "PAID-42", description: "Work",
    amount_minor: 12000, currency: "USD", issue_date: "2026-11-18", status: "paid" };
  const rows = {
    lookup_shared_invoice: [invoice], lookup_shared_payment_context: [], lookup_shared_invoice_parties: [],
    lookup_shared_payment_networks: [], lookup_shared_receipt_destinations: [],
    lookup_shared_payment_receipts: [{ outcome: "VERIFIED", receipt_number: "RCP-42", issued_at: "2026-11-18T04:30:15Z" }],
  };
  const { default: Page } = loadTypeScript("src/app/pay/[token]/page.tsx", {
    "server-only": {},
    "@/lib/supabase/server": { createSupabaseServerClient: async () => ({ rpc: async name => {
      assert.ok(Object.hasOwn(rows, name), `Unexpected RPC ${name}`); return { data: rows[name], error: null };
    } }) },
    "@/components/payer-invoice-frame": { PayerInvoiceFrame() {} },
    "@/components/payer-invoice-sheet": { PayerInvoiceSheet() {} },
    "@/lib/invoice-design": { parseInvoiceItems: () => [] },
    "next/link": { __esModule: true, default() {} },
  });
  const page = await Page({ params: Promise.resolve({ token: "a".repeat(43) }) });
  assert.equal(page.props.isPaid, true);
  assert.equal(page.props.checkout, null);
  assert.equal(page.props.paidAt, "2026-11-18T04:30:15Z");
  assert.equal(page.props.children[0].props.invoiceNumber, "PAID-42");
});

test("Recovered verified settlement hides payment controls and notifies the receipt frame", async t => {
  const previous = { window: globalThis.window, document: globalThis.document, fetch: globalThis.fetch };
  const removed = [], requested = [];
  globalThis.window = { localStorage: { getItem: () => "123e4567-e89b-42d3-a456-426614174000", removeItem: key => removed.push(key) },
    addEventListener() {}, removeEventListener() {} };
  globalThis.document = { visibilityState: "visible", addEventListener() {}, removeEventListener() {} };
  globalThis.fetch = async url => {
    requested.push(url);
    if (url.endsWith("/status")) return Response.json({ settled: true, receipts: [] });
    if (url === "/api/wallet/assets") return Response.json({ assets: [] });
    if (url.endsWith("/capabilities")) return Response.json({ liveQuotesEnabled: true, liveExecutionEnabled: true });
    throw new Error(`Unexpected request ${url}`);
  };
  const harness = createHookHarness();
  t.after(() => {
    harness.dispose();
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete globalThis[key]; else globalThis[key] = value;
    }
  });
  const { InvoiceWalletCheckout } = loadTypeScript("src/components/wallet/invoice-wallet-checkout.tsx", {
    react: harness.hooks,
    "next/navigation": { useRouter: () => ({ refresh() {} }) },
    wagmi: { useAccount: () => ({ isConnected: false }), useConnect: () => ({ connectors: [] }),
      useDisconnect: () => ({}), useSwitchChain: () => ({}), useReadContract: () => ({ data: 0n }) },
    "./wallet-providers": { WalletProviders() {} }, "./evm-wallet-card": { EvmWalletCard() {} },
    "./live-payment-flow": { LivePaymentFlow() {} },
    "@/lib/wallet/rabby-mobile-handoff": { isMobileWalletBrowser: () => false },
  });
  let settled = 0;
  const wrapper = InvoiceWalletCheckout({ shareToken: "a".repeat(43), invoiceNumber: "PAID-42", amountMinor: 12000,
    currency: "USD", status: "open", destinationNetwork: "base-sepolia", onSettled: () => settled++ });
  harness.render(wrapper.props.children.type, wrapper.props.children.props);
  await harness.flush();
  assert.equal(harness.result, null);
  assert.equal(settled, 1);
  assert.equal(removed.length, 1);
  assert.ok(requested.some(url => url.endsWith("/status")));
});
