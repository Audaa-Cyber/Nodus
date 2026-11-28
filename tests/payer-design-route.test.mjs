import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import ts from "typescript";
import { loadTypeScript } from "./load-typescript.mjs";

const require = createRequire(import.meta.url);
const token = Buffer.alloc(32, 3).toString("base64url");
const recipient = `0x${"1".repeat(40)}`;
const currentWallet = `0x${"2".repeat(40)}`;
const networks = loadTypeScript("src/lib/wallet/networks.ts");
const invoice = { link_status: "active", business_name: "Merchant", invoice_number: "NOD-42", description: "Invoice items", amount_minor: 15000,
  currency: "USD", issue_date: "2026-11-18", due_date: null, status: "paid", seller_snapshot: { founder_name: "Actual Founder", founder_title: "Founder", review_url: "https://merchant.example/review" } };

function pageWith({ status = "paid", destinations = [
  { receipt_number: "OTHER-RECEIPT", recipient_address: currentWallet },
  { receipt_number: "RCP-42", recipient_address: recipient },
], destinationError = null } = {}) {
  const output = ts.transpileModule(fs.readFileSync(path.resolve("src/app/pay/[token]/page.tsx"), "utf8"), {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, esModuleInterop: true },
  }).outputText;
  const testModule = { exports: {} };
  const localRequire = name => {
    if (name === "@/lib/payments/share-token") return {
      isValidShareToken: (value) => /^[A-Za-z0-9_-]{43}$/.test(value),
      hashShareToken: (value) => require("node:crypto").createHash("sha256").update(value, "utf8").digest("hex"),
    };
    if (name === "@/lib/supabase/server") return { createSupabaseServerClient: async () => ({ rpc: async method => {
      if (method === "lookup_shared_invoice") return { data: [{ ...invoice, status }], error: null };
      if (method === "lookup_shared_payment_context") return { data: [{ receiving_network: "arbitrum-sepolia", receiving_address: currentWallet }] };
      if (method === "lookup_shared_payment_networks") return { data: [{ receiving_networks: ["base-sepolia"], receiving_address: currentWallet }] };
      if (method === "lookup_shared_invoice_parties") return { data: [{ customer_name: "Customer" }] };
      if (method === "lookup_shared_payment_receipts") return { data: [
        { receipt_number: "PARTIAL-NEWER", outcome: "PARTIAL", destination_network: "base-sepolia", issued_at: "2026-11-19T04:30:15Z" },
        { receipt_number: "RCP-42", outcome: "VERIFIED", destination_network: "arbitrum-sepolia", issued_at: "2026-11-18T04:30:15Z" },
      ] };
      if (method === "lookup_shared_receipt_destinations") return { data: destinations, error: destinationError };
      throw new Error(`Unexpected RPC ${method}`);
    } }) };
    if (name === "@/lib/invoices") return { formatMoney: amount => `$${(amount / 100).toFixed(2)}` };
    if (name === "@/lib/invoice-design") return { parseInvoiceItems: () => [], settlementContract: () => null };
    if (name === "@/lib/wallet/networks") return networks;
    if (name === "@/components/payment-success-card") return { PaymentSuccessCard: function PaymentSuccessCard() {} };
    if (name === "@/components/payer-invoice-frame") return { PayerInvoiceFrame: function PayerInvoiceFrame() {} };
    if (name === "@/components/payer-invoice-sheet") return { PayerInvoiceSheet: function PayerInvoiceSheet() {} };
    if (name === "next/link") return { __esModule: true, default: function Link() {} };
    return require(name);
  };
  new Function("require", "module", "exports", output)(localRequire, testModule, testModule.exports);
  return testModule.exports.default;
}

test("paid refresh projects the historical settlement wallet rather than the merchant's current wallet", async () => {
  const rendered = await pageWith()({ params: Promise.resolve({ token }) });
  const sheet = rendered.props.children[0].props;
  assert.equal(sheet.recipient, "0x111111…111111");
  assert.equal(sheet.network, "Arbitrum Sepolia");
  assert.equal(rendered.props.checkout, null);
  assert.equal(rendered.props.isPaid, true);
  assert.equal(rendered.props.paidAt, "2026-11-18T04:30:15Z");
});

test("unavailable historical recipient evidence does not fall back to a mutable wallet", async () => {
  for (const overrides of [{ destinations: null }, { destinationError: { message: "lookup failed" } }]) {
    const rendered = await pageWith(overrides)({ params: Promise.resolve({ token }) });
    assert.equal(rendered.props.children[0].props.recipient, "Unavailable");
  }
});

test("paid refresh and live checkout receive the same merchant signature and review data", async () => {
  const paid = await pageWith()({ params: Promise.resolve({ token }) });
  const open = await pageWith({ status: "open" })({ params: Promise.resolve({ token }) });
  assert.equal(paid.props.children[0].props.signature, "Actual Founder");
  assert.equal(paid.props.children[0].props.signature, open.props.checkout.sellerDetails.founderName);
  assert.equal(open.props.checkout.sellerDetails.reviewUrl, "https://merchant.example/review");
  assert.equal(open.props.children[0].props.dueDate, "—");
});
