import test from "node:test";
import assert from "node:assert/strict";

let progress;
let verificationMessage;
try {
  ({ paymentProgress: progress, paymentVerificationMessage: verificationMessage } = await import("../src/components/wallet/payer-progress.ts"));
} catch {
  // The first run verifies that the new state adapter is still missing.
}

test("payment progress cannot complete from a broadcast hash alone", () => {
  assert.equal(typeof progress, "function", "payment progress adapter exists");
  assert.equal(progress({ stage: "verifying", depositTxHash: "0x123", approvalTxHash: "0x456", direct: false }).current, 2);
  assert.equal(progress({ stage: "verifying", depositTxHash: "0x123", approvalTxHash: "0x456", direct: false }).complete, false);
});

test("direct USDC transfer skips allowance and waits for server verification", () => {
  assert.equal(typeof progress, "function", "payment progress adapter exists");
  const state = progress({ stage: "authorizing", depositTxHash: null, approvalTxHash: null, direct: true });
  assert.equal(state.current, 1);
  assert.equal(state.allowanceRequired, false);
  assert.equal(state.complete, false);
});

test("only settled state completes all progress steps", () => {
  assert.equal(typeof progress, "function", "payment progress adapter exists");
  const state = progress({ stage: "settled", depositTxHash: "0x123", approvalTxHash: null, direct: true });
  assert.equal(state.current, 3);
  assert.equal(state.complete, true);
});

test("a reserved attempt without wallet transactions cannot imply approval or deposit", () => {
  const state = progress({ stage: "verifying", depositTxHash: null, approvalTxHash: null, direct: false });
  assert.equal(state.current, 0);
  assert.equal(state.complete, false);
});

test("approval-only recovery cannot imply that the source payment was submitted", () => {
  const state = progress({ stage: "verifying", depositTxHash: null, approvalTxHash: "0x456", direct: false });
  assert.equal(state.current, 1);
  assert.equal(state.complete, false);
});

test("broadcasting without a transaction reference cannot imply wallet approval", () => {
  assert.equal(progress({ stage: "broadcasting", depositTxHash: null, approvalTxHash: null, direct: false }).current, 0);
});

test("direct payment recovery skips allowance but cannot imply a submitted transfer", () => {
  assert.equal(progress({ stage: "verifying", depositTxHash: null, approvalTxHash: null, direct: true }).current, 1);
});

test("verification progress preserves the server RPC failure instead of claiming confirmations are pending", () => {
  assert.equal(typeof verificationMessage, "function");
  const message = "NODUS cannot reach the blockchain verification service. Do not submit another payment.";
  assert.equal(verificationMessage({ providerProgress: { message } }), message);
});

test("verification progress only claims block confirmations when the server confirms that state", () => {
  assert.equal(typeof verificationMessage, "function");
  assert.equal(verificationMessage({ waitingForFinality: true }), "Waiting for destination block confirmations.");
  assert.doesNotMatch(verificationMessage({}), /block confirmations|no action is needed/i);
  assert.match(verificationMessage({}), /do not submit another payment/i);
});

test("verification progress safely ignores malformed provider messages", () => {
  assert.equal(typeof verificationMessage, "function");
  for (const message of [null, {}, 42, " "]) {
    assert.equal(typeof verificationMessage({ providerProgress: { message } }), "string");
    assert.match(verificationMessage({ providerProgress: { message } }), /verifying destination settlement/i);
  }
});
