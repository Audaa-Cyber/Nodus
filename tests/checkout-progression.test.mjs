import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
import { loadTypeScript } from "./load-typescript.mjs";

function networkFixture({ mobile = false, approved = true, chainId = 84532, reject = false } = {}) {
  const calls = [];
  let currentChain = chainId;
  const connector = {
    id: mobile ? "walletConnect" : "injected",
    getChainId: async () => currentChain,
    emitter: { emit: (...args) => calls.push(["emit", ...args]), on: (...args) => calls.push(["on", ...args]), off: (...args) => calls.push(["off", ...args]) },
  };
  const { useCheckoutNetwork: createNetworkState } = loadTypeScript("src/components/wallet/use-checkout-network.ts", {
    react: { useState: () => [false, () => {}], useRef: value => ({ current: value }), useCallback: callback => callback },
    wagmi: {
      useAccount: () => ({ connector, address: "0xpayer" }),
      useConnect: () => ({ connectors: [connector], connectAsync: async () => { calls.push(["connect"]); return { accounts: ["0xpayer"] }; } }),
      useDisconnect: () => ({ disconnectAsync: async () => calls.push(["disconnect"]) }),
      useSwitchChain: () => ({ switchChainAsync: async request => {
        calls.push(["switch", request]);
        if (reject) throw new Error("User rejected request");
        currentChain = request.chainId;
      } }),
    },
    "@/lib/wallet/rabby-mobile-handoff": {
      connectWalletConnectWithRequiredChain: async (_connector, _target, connect) => connect(),
      isMobileWalletBrowser: () => mobile,
      walletConnectSessionIncludesChain: async () => approved,
      setWalletConnectSessionDefaultChain: async (_connector, target) => { currentChain = target; calls.push(["align", target]); return true; },
      prepareRabbyForWalletConnectRequest: id => calls.push(["prepare", id]),
    },
  });
  return { ...createNetworkState(), calls, connector };
}

test("shared network switching binds the connector and verifies the resulting chain", async () => {
  const fixture = networkFixture();
  await fixture.switchNetwork(11155111);
  assert.equal(fixture.calls.find(([kind]) => kind === "switch")[1].connector, fixture.connector);
  assert.deepEqual(fixture.calls.at(-1), ["emit", "change", { chainId: 11155111 }]);
  await fixture.switchNetwork(11155111);
  assert.equal(fixture.calls.filter(([kind]) => kind === "switch").length, 1);
});

test("network rejection remains retryable and concurrent switches are blocked", async () => {
  const rejected = networkFixture({ reject: true });
  await assert.rejects(rejected.switchNetwork(11155111), /declined/);
  await assert.rejects(rejected.switchNetwork(11155111), /declined/);
  const fixture = networkFixture();
  const first = fixture.switchNetwork(11155111);
  await assert.rejects(fixture.switchNetwork(11155111), /already pending/);
  await first;
});

test("mobile checkout uses an approved WalletConnect chain and cannot reconnect during authorization", async () => {
  const fixture = networkFixture({ mobile: true });
  await fixture.switchNetwork(11155111, false);
  assert.deepEqual(fixture.calls.find(([kind]) => kind === "align"), ["align", 11155111]);
  assert.equal(fixture.calls.some(([kind]) => kind === "switch"), false);
  const unavailable = networkFixture({ mobile: true, approved: false });
  await assert.rejects(unavailable.switchNetwork(11155111, false), /wallet options/);
  assert.equal(unavailable.calls.some(([kind]) => kind === "disconnect"), false);
});

test("mobile network setup reconnects with the required chain and removes its handoff listener", async () => {
  const fixture = networkFixture({ mobile: true, approved: false });
  await fixture.switchNetwork(11155111);
  assert.equal(fixture.calls.filter(([kind]) => kind === "disconnect").length, 1);
  assert.equal(fixture.calls.filter(([kind]) => kind === "connect").length, 1);
  const registered = fixture.calls.find(([kind]) => kind === "on");
  const removed = fixture.calls.find(([kind]) => kind === "off");
  assert.equal(registered[1], "message");
  assert.equal(registered[2], removed[2]);
  assert.deepEqual(fixture.calls.at(-1), ["emit", "change", { chainId: 11155111 }]);
});

const flow = fs.readFileSync(new URL("../src/components/wallet/live-payment-flow.tsx", import.meta.url), "utf8");
const ast = ts.createSourceFile("flow.tsx", flow, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const functions = [];
function visit(node) {
  if (ts.isFunctionDeclaration(node) && ["handleAuthorizePayment", "executePayment"].includes(node.name?.text)) functions.push(node.getText(ast));
  ts.forEachChild(node, visit);
}
visit(ast);

function executionFixture({ invalidQuote = false, insufficientBalance = false, changedAccount = false } = {}) {
  const requests = [];
  const states = [];
  const errors = [];
  const address = `0x${"1".repeat(40)}`;
  const sourceNetwork = { key: "base-sepolia", chainId: 84532, label: "Base Sepolia" };
  const sourceChain = { id: 84532, nativeCurrency: { symbol: "ETH" }, rpcUrls: { default: { http: ["http://unused.invalid"] } } };
  const quoteSnapshot = { quote: invalidQuote ? "invalid" : "0xabcd", amountReceived: "1.00", feeTotal: "0.01", totalDebit: "1.01",
    quoteExpiresAt: new Date(Date.now() + 120000).toISOString(), quoteExpiryMode: "TIMESTAMP", feeItems: [] };
  const bindings = {
    selectedRoute: { provider: "circle_cctp", sourceNetwork: "base-sepolia", destinationNetwork: "ethereum-sepolia",
      quoteSnapshot, requestedAmount: "1010000", expectedReceivedAmount: "1000000" },
    selectedAsset: { contractAddress: `0x${"2".repeat(40)}` }, activeAddress: address,
    connector: { getProvider: async () => ({}), getAccounts: async () => [changedAccount ? "0xchanged" : address] },
    executionLock: { current: false }, authorizationPending: { current: false }, routeRequest: { current: 0 }, attemptId: null, circleQuote: null,
    setStage: state => states.push(state), setStatusMessage() {}, setFlowError: error => errors.push(error), setWalletRejected() {},
    setCircleQuote() {}, setRecoveryRequired() {}, setAttemptId() {}, shareToken: "test-token", lastExpiredRouteRefresh: { current: null },
    getWalletNetwork: key => key === "base-sepolia" ? sourceNetwork : { chainId: 11155111 }, evmWalletChains: [sourceChain],
    resolveCircleBridgeRoute: () => ({ sourceChainKey: "Base_Sepolia", destChainKey: "Ethereum_Sepolia" }), switchNetwork: async () => {},
    getCircleChain: () => ({ tokenMessengerAddress: "0xmessenger" }), CIRCLE_TESTNET_TOKEN_MESSENGER_WITH_FEES: "0xmessenger",
    createPublicClient: () => ({ readContract: async () => insufficientBalance ? 0n : 2000000n, getBalance: async () => 100n }),
    custom: provider => provider, http: url => url, parseAbi: abi => abi,
    estimateCircleSourceGas: async () => ({ estimatedGasWei: 10n }), usdcToBaseUnits: amount => String(Math.round(Number(amount) * 1e6)),
    createIdempotencyKey: () => "test-key", isWalletUserRejection: () => false,
    fetch: async (url, request) => { requests.push({ url, body: JSON.parse(request.body) }); return { ok: false, json: async () => ({ error: "Test reservation rejected" }) }; },
    require: name => {
      if (name === "@circle-fin/app-kit") return { AppKit: class { getSupportedChains() { return [{ chain: "Base_Sepolia" }]; } } };
      if (name === "@circle-fin/adapter-viem-v2") return { createViemAdapterFromProvider: async () => ({}) };
      throw new Error(`Unexpected dependency ${name}`);
    },
  };
  const compiled = ts.transpileModule(functions.join("\n"), { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS } }).outputText;
  const authorize = new Function(...Object.keys(bindings), `${compiled}; return handleAuthorizePayment;`)(...Object.values(bindings));
  return { authorize, requests, states, errors };
}

test("one approval click validates a fresh Circle quote and immediately requests the payment attempt", async () => {
  const fixture = executionFixture();
  await fixture.authorize();
  assert.equal(fixture.requests.length, 1);
  assert.match(fixture.requests[0].url, /\/attempt$/);
  assert.equal(fixture.requests[0].body.quoteSnapshot.quote, "0xabcd");
  assert.equal(fixture.requests[0].body.requestedAmount, "1010000");
  assert.equal(fixture.states.includes("idle"), false);
  assert.equal(fixture.errors.at(-1), "Test reservation rejected");
});

test("double approval clicks cannot reserve duplicate attempts", async () => {
  const fixture = executionFixture();
  await Promise.all([fixture.authorize(), fixture.authorize()]);
  assert.equal(fixture.requests.length, 1);
});

test("invalid quotes, insufficient funds, and changed accounts prevent attempt creation", async () => {
  for (const options of [{ invalidQuote: true }, { insufficientBalance: true }, { changedAccount: true }]) {
    const fixture = executionFixture(options);
    await fixture.authorize();
    assert.equal(fixture.requests.length, 0);
    assert.equal(fixture.states.at(-1), "error");
    assert.ok(fixture.errors.at(-1));
  }
});

function checkoutFixture() {
  const slots = [];
  let cursor = 0;
  let effects = [];
  const cleanups = [];
  const account = { isConnected: false, address: undefined, chainId: undefined, connector: {} };
  const network = { key: "base-sepolia", chainId: 84532, label: "Base Sepolia", family: "evm" };
  let capabilities = false;
  const dependenciesChanged = (before, after) => !before || before.length !== after.length || before.some((value, index) => value !== after[index]);
  const react = {
    useState(initial) {
      const position = cursor++;
      if (!slots[position]) slots[position] = { value: typeof initial === "function" ? initial() : initial };
      return [slots[position].value, update => { slots[position].value = typeof update === "function" ? update(slots[position].value) : update; }];
    },
    useRef(value) { const position = cursor++; return slots[position] ??= { current: value }; },
    useMemo(callback, dependencies) {
      const position = cursor++;
      if (!slots[position] || dependenciesChanged(slots[position].dependencies, dependencies)) slots[position] = { value: callback(), dependencies };
      return slots[position].value;
    },
    useEffect(callback, dependencies) {
      const position = cursor++;
      if (!slots[position] || dependenciesChanged(slots[position].dependencies, dependencies)) {
        slots[position] = { dependencies };
        effects.push(() => { cleanups[position]?.(); cleanups[position] = callback(); });
      }
    },
  };
  react.useCallback = (callback, dependencies) => react.useMemo(() => callback, dependencies);
  function LivePaymentFlow() {}
  const { InvoiceWalletCheckout } = loadTypeScript("src/components/wallet/invoice-wallet-checkout.tsx", {
    react,
    "next/navigation": { useRouter: () => ({ refresh() {} }) },
    wagmi: { useAccount: () => account, useDisconnect: () => ({}), useReadContract: () => ({ data: 2000000n }) },
    viem: { formatUnits: () => "2", parseAbi: value => value },
    "@/lib/wallet/networks": {
      circleTestnetUsdcNetworks: [network], resolveCheckoutSource: () => network, getWalletNetwork: () => network,
      getEvmWalletNetwork: () => network, getCircleTestnetUsdcNetworkForChainId: () => network,
      formatNetworkLabel: value => value, shortenHex: value => value,
    },
    "./use-checkout-network": { useCheckoutNetwork: () => ({ refreshNetwork, switchNetwork: async () => {}, isSwitchingChain: false }) },
    "./evm-wallet-card": { EvmWalletCard: function EvmWalletCard() {} },
    "./wallet-providers": { WalletProviders: function WalletProviders() {} },
    "./live-payment-flow": { LivePaymentFlow },
    "./payer-dialog": { lockPayerDialogBackground() {}, trapPayerDialogFocus() {} },
  });
  function refreshNetwork() {}
  const props = { autoOpen: true, shareToken: "test", invoiceNumber: "INV-1", amountMinor: 100, currency: "USD", status: "open", destinationNetwork: "base-sepolia", destinationNetworks: ["base-sepolia"] };
  const child = InvoiceWalletCheckout(props).props.children;
  return {
    account, LivePaymentFlow,
    setCapabilities(value) { capabilities = value; },
    async fetch(url) {
      if (url === "/api/wallet/assets") return { ok: true, json: async () => ({ assets: [{ symbol: "USDC", network, assetId: "usdc", contractAddress: "0xtoken", decimals: 6 }] }) };
      if (url.endsWith("/capabilities")) return { ok: true, json: async () => ({ liveQuotesEnabled: capabilities, liveExecutionEnabled: capabilities }) };
      throw new Error(`Unexpected fetch ${url}`);
    },
    async render() {
      let rendered;
      for (let pass = 0; pass < 4; pass++) {
        cursor = 0;
        rendered = child.type(child.props);
        const pending = effects; effects = [];
        for (const effect of pending) effect();
        await new Promise(resolve => setImmediate(resolve));
      }
      return rendered;
    },
    cleanup() { for (const cleanup of cleanups) cleanup?.(); },
  };
}

function findElement(node, predicate) {
  if (!node || typeof node !== "object") return null;
  if (Array.isArray(node)) return node.map(child => findElement(child, predicate)).find(Boolean);
  if (predicate(node)) return node;
  return findElement(node.props?.children, predicate);
}

async function withCheckout(callback) {
  const original = { window: globalThis.window, document: globalThis.document, fetch: globalThis.fetch, HTMLElement: globalThis.HTMLElement };
  const fixture = checkoutFixture();
  globalThis.HTMLElement = class HTMLElement {};
  globalThis.window = { localStorage: { getItem: () => null }, addEventListener() {}, removeEventListener() {} };
  globalThis.document = { addEventListener() {}, removeEventListener() {} };
  globalThis.fetch = fixture.fetch;
  try { await callback(fixture); }
  finally {
    fixture.cleanup();
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete globalThis[key]; else globalThis[key] = value;
    }
  }
}

test("capability failure stays actionable after connection and retry advances to payment review", async () => {
  await withCheckout(async fixture => {
    fixture.account.isConnected = true;
    fixture.account.address = "0xpayer";
    fixture.account.chainId = 84532;
    let rendered = await fixture.render();
    const retry = findElement(rendered, node => node.type === "button" && node.props.children === "Retry checkout");
    assert.ok(retry);
    assert.equal(retry.props.disabled, false);
    fixture.setCapabilities(true);
    retry.props.onClick();
    await new Promise(resolve => setImmediate(resolve));
    rendered = await fixture.render();
    const live = findElement(rendered, node => node.type === fixture.LivePaymentFlow);
    assert.ok(live);
    assert.equal(live.props.optionsOpen, false);
    assert.ok(live.props.reviewRequest > 0);
  });
});

test("connecting a wallet closes wallet options and opens payment review automatically", async () => {
  await withCheckout(async fixture => {
    fixture.setCapabilities(true);
    let rendered = await fixture.render();
    assert.equal(findElement(rendered, node => node.props?.className === "ov").props.hidden, false);
    fixture.account.isConnected = true;
    fixture.account.address = "0xpayer";
    fixture.account.chainId = 84532;
    rendered = await fixture.render();
    const live = findElement(rendered, node => node.type === fixture.LivePaymentFlow);
    assert.ok(live);
    assert.equal(live.props.optionsOpen, false);
    assert.ok(live.props.reviewRequest > 0);
    live.props.onExecutionStateChange(true);
    fixture.account.isConnected = false;
    fixture.account.address = undefined;
    rendered = await fixture.render();
    assert.ok(findElement(rendered, node => node.type === fixture.LivePaymentFlow), "pending execution keeps its recovery UI after disconnect");
  });
});
