import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { formatEther } from "viem";
import { loadTypeScript } from "./load-typescript.mjs";

const flow = await readFile(new URL("../src/components/wallet/live-payment-flow.tsx", import.meta.url), "utf8");
const styles = await readFile(new URL("../src/app/globals.css", import.meta.url), "utf8");
const { formatMoney, formatBaseUnits } = loadTypeScript("src/lib/invoices.ts");
const { shortenHex, getWalletNetwork, evmWalletChains } = loadTypeScript("src/lib/wallet/networks.ts");
const route = {
  id: "cross-chain", provider: "circle_cctp", providerLabel: "Circle CCTP",
  requestedAmount: "10000000", sourceDecimals: 6, sourceSymbol: "USDC", sourceNetwork: "base-sepolia",
  destinationNetwork: "arbitrum-sepolia", recipientAddress: "0x1234567890123456789012345678901234567890",
  quoteSnapshot: { feeTotal: "0.01" },
};

// Render the production review JSX without running wallet/network effects.
const flowAst = ts.createSourceFile("flow.tsx", flow, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
let reviewMarkup;
function findReview(node) {
  if (ts.isJsxElement(node) && node.openingElement.attributes.properties.some(attribute =>
    ts.isJsxAttribute(attribute) && attribute.name.getText(flowAst) === "className" &&
    attribute.initializer?.text === "payer-route-review")) reviewMarkup = node.getText(flowAst);
  ts.forEachChild(node, findReview);
}
findReview(flowAst);
assert.ok(reviewMarkup, "payment review exists");
const compiledReview = ts.transpileModule(`return (${reviewMarkup});`, { compilerOptions: { jsx: ts.JsxEmit.React } }).outputText;
function renderReview(overrides = {}) {
  const context = {
    stage: "idle", timeRemainingSeconds: 90, loadingRoutes: false, routesError: "",
    routes: [route], selectedRoute: route, selectedRouteIndex: 0,
    invoiceNumber: "INV-42", amountMinor: 1000, currency: "USD", circleQuote: null,
    approvalTxHash: null, depositTxHash: null, statusMessage: "", recoveryRequired: false,
    sourceTransactionReferenceMissing: false, attemptId: null, destinationReceipts: [], flowError: "",
    busy: false, actionLabel: "Approve & Pay", formatMoney, formatBaseUnits, formatEther,
    shortenHex, getWalletNetwork, evmWalletChains, ...overrides,
  };
  return renderToStaticMarkup(new Function("React", ...Object.keys(context), compiledReview)(React, ...Object.values(context)));
}
const fields = html => [...html.matchAll(/<dt>([^<]+)<\/dt>/g)].map(match => match[1]);

test("expired quotes are cleared, route discovery refreshes once per stale route, and the payer can request a new quote", () => {
  assert.match(flow, /if \(!Number\.isFinite\(expiresAt\) \|\| expiresAt <= Date\.now\(\)\) \{[\s\S]*?setCircleQuote\(null\);[\s\S]*?lastExpiredRouteRefresh\.current === expiredRouteKey[\s\S]*?await fetchRoutes\(\);/);
  assert.match(flow, /Route information refreshed\. Review the updated amounts, then approve the payment\./);
  assert.match(flow, /const actionLabel = "Approve & Pay"/);
  assert.match(flow, /const quoteExpiresAt = circleQuote\?\.expiresAt \?\? selectedRoute\?\.quoteExpiresAt/);
});

test("wallet rejection and uncertain Circle execution remain distinct without client-side reservation release or retry", () => {
  assert.match(flow, /code === "4001" \|\| code === "action_rejected" \|\| name === "userrejectedrequesterror"/);
  assert.match(flow, /Your wallet rejected a request\. The server execution reservation remains active/);
  assert.match(flow, /Circle execution status is uncertain after reservation\. A source burn may have broadcast/);
  assert.match(flow, /if \(circleExecutionStarted\) \{\s*setStage\("verifying"\);\s*setRecoveryRequired\(true\);/);
  assert.doesNotMatch(flow, /clearCircleExecutionReservation|releaseCircleExecutionReservation/);
});

test("Circle source-fee SDK capability is checked before reserving an attempt", () => {
  const capabilityCheck = flow.indexOf('getSupportedChains("bridge", { sourceFeeSupported: true })');
  const reservationRequest = flow.indexOf("/attempt/${currentAttemptId}/start");
  assert.ok(capabilityCheck >= 0);
  assert.ok(reservationRequest > capabilityCheck, "SDK capability check must run before the one-shot reservation");
  assert.match(flow, /Circle App Kit .* source-fee support is not loaded[\s\S]*No payment attempt was reserved/);
});

test("payment review keeps a compact title, countdown, and essential fields without execution paragraphs", () => {
  for (const provider of ["circle_direct", "circle_cctp"]) {
    const html = renderReview({ selectedRoute: { ...route, provider } });
    assert.deepEqual(fields(html), provider === "circle_direct"
      ? ["Invoice", "Amount", "You pay", "Recipient"]
      : ["Invoice", "Amount", "You pay", "Fee", "Recipient"]);
    assert.equal((html.match(/<h3\b/g) ?? []).length, 1);
    assert.match(html, />Confirm payment<\/h3>/);
    assert.match(html, /Quote expires in: 1:30/);
    assert.match(html, /INV-42/);
    assert.ok(html.includes(formatMoney(1000, "USD")));
    assert.match(html, /10 USDC on Base Sepolia/);
    assert.ok(html.includes(shortenHex(route.recipientAddress, { prefix: 8, suffix: 6 })));
    assert.ok(html.includes(getWalletNetwork(route.destinationNetwork).label));
    assert.ok(!html.includes(route.recipientAddress));
    assert.match(html, /<button[^>]*class="cta"[^>]*>Approve &amp; Pay<\/button>/);
    assert.doesNotMatch(html, /LIVE ROUTE EXECUTION|wallet-execution-steps|Step 1:|Step 2:|Direct payment\. Same network|Routing engine|Expected received|Minimum received|Network fees/);
  }
  const submitted = renderReview({ approvalTxHash: "0x" + "a".repeat(64), depositTxHash: "0x" + "b".repeat(64) });
  assert.deepEqual(fields(submitted).slice(-2), ["USDC approval", "Source burn"]);
});

test("payment review shows one cross-chain fee total and adds estimated gas only with a Circle quote", () => {
  const beforeQuote = renderReview();
  assert.match(beforeQuote, /<dt>Fee<\/dt><dd>0\.01 USDC<\/dd>/);
  assert.doesNotMatch(beforeQuote, /estimated gas/);
  const circleQuote = { totalDebit: "10.02", feeTotal: "0.02", gasWei: "123456000000000" };
  const quoted = renderReview({ circleQuote });
  assert.equal(fields(quoted).filter(field => field === "Fee").length, 1);
  assert.match(quoted, /10\.02 USDC on Base Sepolia/);
  assert.match(quoted, /<dt>Fee<\/dt><dd>0\.02 USDC<span> \+ 0\.000123456 ETH estimated gas<\/span><\/dd>/);
  assert.equal(fields(quoted).length, 5);
  assert.doesNotMatch(renderReview({ selectedRoute: { ...route, provider: "circle_direct" } }), /<dt>Fee<\/dt>|estimated gas/);
  assert.ok(fields(renderReview({ selectedRoute: { ...route, provider: "circle_direct" }, circleQuote })).includes("Fee"));
});

test("recovery automatically verifies the saved source hash without asking the payer to paste it", () => {
  const recovery = flow.slice(flow.indexOf("{(recoveryRequired || sourceTransactionReferenceMissing) && attemptId"), flow.indexOf("{destinationReceipts.length"));
  assert.match(flow, /typeof data\.attempt\?\.transaction_hash === "string"/);
  assert.match(flow, /setDepositTxHash\(data\.attempt\.transaction_hash\)/);
  assert.match(flow, /else if \(data\.sourceTransactionReferenceMissing\) \{[\s\S]*?No payment transaction hash is saved to this reserved attempt/);
  assert.match(recovery, /sourceTransactionReferenceMissing \? "Transaction Reference Not Saved"/);
  assert.match(recovery, /sourceTransactionReferenceMissing\s*\? statusMessage/);
  assert.match(flow, /\/progress`/);
  assert.match(flow, /kit\.retryBridge\(bridgeRes, \{ from: adapter \}\)/);
  assert.doesNotMatch(recovery, /<input|transaction hash below|Resume verification/);
  assert.doesNotMatch(flow, /recoveryTxHash|attachRecoveredSourceTransaction/);
  assert.doesNotMatch(flow, /Optional USDC approval transaction hash/);
  assert.match(styles, /\.wallet-recovery-panel/);
});

test("reference recovery uses attempt-scoped backups and never re-enables approval-only execution", () => {
  assert.match(flow, /referenceWriter\.persist\(currentAttemptId/);
  assert.match(flow, /const references = referenceWriter\.read\(attemptId\)/);
  assert.match(flow, /const saved = await referenceWriter\.persist\(attemptId\)/);
  const approvalRecovery = flow.slice(flow.indexOf("} else if (data.attempt?.circle_approval_tx_hash)"), flow.indexOf("} else if (data.sourceTransactionReferenceMissing)"));
  assert.match(approvalRecovery, /setRecoveryRequired\(true\)/);
  assert.doesNotMatch(approvalRecovery, /setStage\("idle"\)|Ready to authorize/);
  assert.doesNotMatch(flow, /\.catch\(\(\) => \{\}\)/);
  assert.match(flow, /if \(checking\) return/);
});

test("Circle checkout uses the server quote and estimates source gas for the selected network", () => {
  assert.match(flow, /import\s*\{[^}]*estimateCircleSourceGas[^}]*\}\s*from\s*"@\/lib\/payments\/circle-gas-estimation"/);
  assert.match(flow, /const gasEstimate = await estimateCircleSourceGas\(\{[\s\S]*?payerAddress: activeAddress as `0x\$\{string\}`,\s*amountBaseUnits: requiredUsdcBaseUnits,\s*publicClient,/);
  assert.match(flow, /const signedQuote = quoteSnapshot\.quote/);
  assert.match(flow, /fallbackChain: sourceChain/);
  assert.match(flow, /address: selectedAsset\.contractAddress as `0x\$\{string\}`/);
  // Execute the real guards so braces or string interpolation changes do not
  // masquerade as a missing insufficient-funds check.
  const ast = ts.createSourceFile("flow.tsx", flow, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const guards = [];
  const visit = node => {
    if (ts.isIfStatement(node) && ["nativeBalance < estimatedGasWei", "usdcBalance < requiredUsdcBaseUnits"].includes(node.expression.getText(ast))) guards.push(node.getText(ast));
    ts.forEachChild(node, visit);
  };
  visit(ast);
  assert.equal(guards.length, 2);
  const check = new Function("usdcBalance", "requiredUsdcBaseUnits", "nativeBalance", "estimatedGasWei", "sourceNetwork", "sourceChain", guards.join("\n"));
  const network = { label: "Base Sepolia" }, chain = { nativeCurrency: { symbol: "ETH" } };
  assert.doesNotThrow(() => check(10n, 10n, 20n, 20n, network, chain));
  assert.throws(() => check(9n, 10n, 20n, 20n, network, chain), /Insufficient Base Sepolia USDC/);
  assert.throws(() => check(10n, 10n, 19n, 20n, network, chain), /Insufficient Base Sepolia ETH/);
  assert.doesNotMatch(flow, /estimate\.gasFees\.filter/);
  assert.doesNotMatch(flow, /kit\.estimateBridge/);
  const quoted = renderReview({ circleQuote: { totalDebit: "10.02", feeTotal: "0.02", gasWei: "1000000000000000" } });
  assert.match(quoted, /0\.001 ETH estimated gas/);
  assert.doesNotMatch(renderReview(), /estimated gas/);
});

test("Circle quote expiry metadata survives checkout preparation and reaches attempt validation", () => {
  assert.match(flow, /const quoteExpiryMode = quoteSnapshot\.quoteExpiryMode/);
  assert.match(flow, /const quoteExpiresAtBlock = quoteSnapshot\.quoteExpiresAtBlock/);
  assert.match(flow, /quoteExpiryMode,\s*\.\.\.\(quoteExpiryMode === "BLOCK_NUMBER" \? \{ quoteExpiresAtBlock: quoteExpiresAtBlock as number \} : \{\}\)/);
  assert.match(flow, /quoteExpiryMode: preparedQuote\.quoteExpiryMode/);
  assert.match(flow, /quoteExpiresAtBlock: preparedQuote\.quoteExpiresAtBlock/);
  assert.match(flow, /process\.env\.NODE_ENV === "development" && typeof attemptData\.reason === "string"/);
});
