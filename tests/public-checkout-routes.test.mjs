import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { NextResponse } from "next/server.js";
import { loadTypeScript } from "./load-typescript.mjs";

const token = Buffer.alloc(32, 7).toString("base64url");
const invoiceContext = {
  invoice_id: "123e4567-e89b-42d3-a456-426614174000",
  invoice_number: "NOD-2026-0042",
  amount_minor: 18500,
  currency: "USD",
  invoice_status: "open",
  receiving_address: "0x1111111111111111111111111111111111111111",
  receiving_network: "arbitrum-sepolia",
};
const rpcCalls = [];
const invoiceOptions = { receiving_networks: ["arbitrum-sepolia", "base-sepolia"], receiving_address: invoiceContext.receiving_address };

mock.module("server-only", { defaultExport: {} });
mock.module(new URL("../src/lib/supabase/server.ts", import.meta.url).href, {
  namedExports: {
    createSupabaseAnonymousServerClient: () => ({
      rpc: async (...args) => {
        rpcCalls.push(args);
        return { data: [args[0] === "lookup_shared_payment_networks" ? invoiceOptions : invoiceContext], error: null };
      },
    }),
    createSupabaseServerClient: () => { throw new Error("cookie-bound client cannot resolve public checkout context"); },
  },
});

const { lookupPublicPaymentContext } = await import("../src/lib/payments/public-payment-context.ts");
const routeSource = await readFile(new URL("../src/app/api/pay/[token]/routes/route.ts", import.meta.url), "utf8");
const attemptSource = await readFile(new URL("../src/app/api/pay/[token]/attempt/route.ts", import.meta.url), "utf8");
const invoicePageSource = await readFile(new URL("../src/app/pay/[token]/page.tsx", import.meta.url), "utf8");
const checkoutSource = await readFile(new URL("../src/components/wallet/invoice-wallet-checkout.tsx", import.meta.url), "utf8");
const liveFlowSource = await readFile(new URL("../src/components/wallet/live-payment-flow.tsx", import.meta.url), "utf8");

test("public Circle invoice context hashes the path share token and uses an anonymous RPC client", async () => {
  rpcCalls.length = 0;
  const result = await lookupPublicPaymentContext(token);
  assert.equal(result.context, invoiceContext);
  assert.equal(result.error, null);
  assert.equal(result.options, invoiceOptions);
  assert.deepEqual(rpcCalls, [["lookup_shared_payment_context", {
    p_token_hash: createHash("sha256").update(token, "utf8").digest("hex"),
  }], ["lookup_shared_payment_networks", {
    p_token_hash: createHash("sha256").update(token, "utf8").digest("hex"),
  }]]);
  assert.match(routeSource, /lookupPublicPaymentContext\(token\)/);
  assert.doesNotMatch(routeSource, /createSupabaseServerClient/);
  assert.match(invoicePageSource, /shareToken=\{token\}/);
  assert.match(checkoutSource, /<LivePaymentFlow[\s\S]*?shareToken=\{shareToken\}/);
  assert.match(liveFlowSource, /fetch\(`\/api\/pay\/\$\{encodeURIComponent\(shareToken\)\}\/routes`/);
});

function routeFixture() {
  const calls = [];
  const invoice = { ...invoiceContext };
  const options = { ...invoiceOptions, receiving_networks: ["arbitrum-sepolia", "base-sepolia"] };
  const usdcAddress = "0x036CbD53842c5426634e7929541eC2318f3dCF7e";
  const { POST } = loadTypeScript("src/app/api/pay/[token]/routes/route.ts", {
    "next/server": { NextResponse },
    "@/lib/payments/public-payment-context": { lookupPublicPaymentContext: async () => ({ context: invoice, options, error: null }) },
    "@/lib/server/circle": { getCircleChain: key => ["base-sepolia", "arbitrum-sepolia"].includes(key) ? { usdcAddress } : null },
    "@/lib/server/circle-quote-validation": { CircleQuoteValidationError: Error },
    "@/lib/payments/route-orchestrator": { discoverPaymentRoutes: async input => { calls.push(input); return { routes: [] }; } },
  });
  const invoke = changes => POST(new Request("https://nodus.test/api/pay/routes", { method: "POST", body: JSON.stringify({
    sourceAssetId: "base-sepolia:usdc", sourceNetwork: "base-sepolia", sourceSymbol: "USDC", sourceDecimals: 6,
    sourceContractAddress: usdcAddress, destinationNetwork: "arbitrum-sepolia", ...changes,
  }) }), { params: Promise.resolve({ token }) });
  return { calls, invoice, options, invoke };
}

test("route discovery uses server amounts and recipients and rejects unapproved destinations", async () => {
  const fixture = routeFixture();
  const response = await fixture.invoke({ amountMinor: 1, recipientAddress: "attacker", currency: "ETH" });
  assert.equal(response.status, 200);
  assert.equal(fixture.calls[0].amountMinor, 18500);
  assert.equal(fixture.calls[0].currency, "USD");
  assert.equal(fixture.calls[0].recipientAddress, "0x1111111111111111111111111111111111111111");
  assert.equal(fixture.calls[0].destinationNetwork, "arbitrum-sepolia");
  assert.equal((await fixture.invoke({ destinationNetwork: "optimism-sepolia" })).status, 400);
  assert.equal(fixture.calls.length, 1);
  fixture.invoice.invoice_status = "paid";
  assert.equal((await fixture.invoke({})).status, 409);
  assert.equal(fixture.calls.length, 1);
});

test("network selection supports each configured destination and rejects forged source tokens", async () => {
  const fixture = routeFixture();
  for (const destinationNetwork of ["base-sepolia", "arbitrum-sepolia"]) {
    assert.equal((await fixture.invoke({ destinationNetwork })).status, 200);
    assert.equal(fixture.calls.at(-1).destinationNetwork, destinationNetwork);
  }
  assert.equal((await fixture.invoke({ sourceContractAddress: "0x2222222222222222222222222222222222222222" })).status, 400);
  assert.equal((await fixture.invoke({ sourceDecimals: 18 })).status, 400);
  assert.equal((await fixture.invoke({ sourceSymbol: "ETH" })).status, 400);
  assert.equal(fixture.calls.length, 2);
});

test("CCTP routes carry a server fetched Circle quote and attempts revalidate it with Circle", () => {
  assert.match(routeSource, /fetchCircleReceiveExactQuote/);
  assert.match(routeSource, /routes\.push\(\{[\s\S]*?quoteSnapshot:[\s\S]*?quote: quote\.quote/);
  assert.doesNotMatch(routeSource, /routes:\s*result\.routes/);
  assert.match(attemptSource, /validateCircleSignedQuote/);
  assert.match(attemptSource, /circle_quote_validation_unavailable/);
});
