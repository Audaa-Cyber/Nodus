import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const flow = await readFile(new URL("../src/components/wallet/live-payment-flow.tsx", import.meta.url), "utf8");
const styles = await readFile(new URL("../src/app/globals.css", import.meta.url), "utf8");

test("expired quotes are cleared, route discovery refreshes once per stale route, and the payer can request a new quote", () => {
  assert.match(flow, /if \(!Number\.isFinite\(expiresAt\) \|\| expiresAt <= Date\.now\(\)\) \{[\s\S]*?setCircleQuote\(null\);[\s\S]*?lastExpiredRouteRefresh\.current === expiredRouteKey[\s\S]*?await fetchRoutes\(\);/);
  assert.match(flow, /Route information refreshed\. Request a fresh Circle quote to continue\./);
  assert.match(flow, /circleQuote\s*\? `Authorize payment \(\$\{circleQuote\.totalDebit\} USDC\)`\s*: "Get Circle quote"/);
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

test("Circle authorization explains approval, burn authorization, and the limits of cancellation", () => {
  assert.match(flow, /Step 1: USDC approval/);
  assert.match(flow, /Step 2: CCTP burn authorization/);
  assert.match(flow, /A broadcast CCTP burn cannot simply be cancelled/);
  assert.match(styles, /\.wallet-execution-steps/);
});

test("Circle fee disclosure avoids a duplicated total and separates expected from minimum receipt", () => {
  assert.match(flow, /circleQuote\.feeItems\.length > 0 \? circleQuote\.feeItems\.map/);
  assert.match(flow, /Circle fees total/);
  assert.match(flow, /<dt>Expected received<\/dt>[\s\S]*?<dt>Minimum received<\/dt>/);
  assert.doesNotMatch(flow, /Expected \/ minimum received/);
  assert.match(flow, /!circleQuote && <div><dt>Network fees<\/dt>/);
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
  assert.match(flow, /Estimated \{getWalletNetwork\(selectedRoute\.sourceNetwork\)/);
});

test("Circle quote expiry metadata survives checkout preparation and reaches attempt validation", () => {
  assert.match(flow, /const quoteExpiryMode = quoteSnapshot\.quoteExpiryMode/);
  assert.match(flow, /const quoteExpiresAtBlock = quoteSnapshot\.quoteExpiresAtBlock/);
  assert.match(flow, /quoteExpiryMode,\s*\.\.\.\(quoteExpiryMode === "BLOCK_NUMBER" \? \{ quoteExpiresAtBlock: quoteExpiresAtBlock as number \} : \{\}\)/);
  assert.match(flow, /quoteExpiryMode: circleQuote\.quoteExpiryMode/);
  assert.match(flow, /quoteExpiresAtBlock: circleQuote\.quoteExpiresAtBlock/);
  assert.match(flow, /process\.env\.NODE_ENV === "development" && typeof attemptData\.reason === "string"/);
});
