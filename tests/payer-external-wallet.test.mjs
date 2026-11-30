import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { loadTypeScript } from "./load-typescript.mjs";

const read = (file) => fs.readFileSync(path.resolve(file), "utf8");

test("payer checkout offers exactly MetaMask, Rabby, and Coinbase with mobile wallet handoff", () => {
  const checkout = read("src/components/wallet/invoice-wallet-checkout.tsx");
  const providers = read("src/components/wallet/wallet-providers.tsx");
  const walletCard = read("src/components/wallet/evm-wallet-card.tsx");
  const idempotencyKey = read("src/lib/idempotency-key.ts");
  const networkSwitch = read("src/components/wallet/use-checkout-network.ts");
  const rabbyMobileHandoff = read("src/lib/wallet/rabby-mobile-handoff.ts");

  assert.ok(!checkout.includes("CircleGuestWalletCard"));
  assert.ok(!checkout.includes("walletMethod"));
  assert.match(providers, /injected\(\{ target: "metaMask" \}\)/);
  assert.match(providers, /id: "rabby", name: "Rabby Wallet", provider: "isRabby"/);
  assert.match(providers, /injected\(\{ target: "coinbaseWallet" \}\)/);
  assert.match(providers, /multiInjectedProviderDiscovery:\s*false/);
  assert.ok(!providers.includes("circleWalletConnector"));
  assert.match(walletCard, /id: "metaMask", name: "MetaMask"/);
  assert.match(walletCard, /id: "rabby", name: "Rabby Wallet"/);
  assert.match(walletCard, /id: "coinbaseWallet", name: "Coinbase Wallet"/);
  assert.match(walletCard, /https:\/\/link\.metamask\.io\/dapp\//);
  assert.match(walletCard, /https:\/\/go\.cb-w\.com\/dapp\?cb_url=/);
  assert.match(walletCard, /rabby:\/\/wc\?uri=/);
  assert.ok(!walletCard.includes("await switchChainAsync({ chainId: selectedChainId"));
  assert.match(walletCard, /connectWalletConnectWithRequiredChain\([\s\S]*connectAsync\(\{ connector: walletConnectConnector \}\)/);
  assert.match(walletCard, /window\.location\.href/);
  assert.match(walletCard, /await switchNetwork\(targetId\)/);
  assert.match(checkout, /await switchNetwork\(targetChainId\)/);
  assert.match(networkSwitch, /switchChainAsync\(\{ chainId: targetChainId, connector \}\)/);
  assert.match(checkout, /Refresh wallet network/);
  assert.match(networkSwitch, /prepareRabbyForWalletConnectRequest\(connector\.id\)/);
  assert.match(networkSwitch, /Approve the selected network in wallet options before paying/);
  assert.match(rabbyMobileHandoff, /window\.localStorage\.setItem\([\s\S]*WALLETCONNECT_DEEPLINK_CHOICE,[\s\S]*href: "rabby:\/\/"/);
  assert.match(rabbyMobileHandoff, /walletConnectSessionIncludesChain/);
  assert.match(networkSwitch, /The WalletConnect session could not select this network/);
  assert.match(checkout, /idempotencyKey: createIdempotencyKey\(\)/);
  assert.match(idempotencyKey, /cryptoApi\.getRandomValues/);
  assert.match(checkout, /isUnsupportedEvmNetwork && \(/);
  assert.ok(!checkout.includes("This Rabby WalletConnect session cannot switch"));
  assert.match(walletCard, /MetaMask, Rabby, or Coinbase Wallet/);
  assert.match(walletCard, /opens the selected wallet with this invoice/);
  assert.match(walletCard, /is not available in this browser/);
  assert.match(walletCard, /connection was declined/i);
});

function profileFixture() {
  const writes = [];
  const { updateBusinessProfileAction } = loadTypeScript("src/app/actions/profile.ts", {
    "next/cache": { revalidatePath() {} },
    "next/navigation": { redirect() { throw new Error("unexpected redirect"); }, RedirectType: {} },
    "@/lib/auth/business-context": {
      invalidateBusinessProfileCache() {},
      getBusinessContext: async () => ({ user: { id: "merchant-a" }, supabase: {
        from(table) {
          assert.equal(table, "business_profiles");
          return { update(values) {
            writes.push(values);
            return { eq(column, owner) {
              assert.equal(column, "owner_user_id"); assert.equal(owner, "merchant-a");
              return { select: () => ({ maybeSingle: async () => ({ data: { id: "business-a" }, error: null }) }) };
            } };
          } };
        },
      } }),
    },
  });
  return { writes, async save(address, networks) {
    const form = new FormData(); form.set("businessName", "Merchant"); form.set("receivingAddress", address);
    networks.forEach(network => form.append("receivingNetworks", network));
    return updateBusinessProfileAction({}, form);
  } };
}

test("merchant external-wallet setup rejects invalid addresses and unsupported networks", async () => {
  const fixture = profileFixture();
  const wallet = "0x1111111111111111111111111111111111111111";
  for (const [address, networks] of [[wallet, []], ["invalid", ["base-sepolia"]], ["", ["base-sepolia"]], [wallet, ["solana"]]]) {
    assert.equal(typeof (await fixture.save(address, networks)).error, "string");
  }
  assert.equal(fixture.writes.length, 0);
});

test("Circle Bridge Kit and verified settlement flow remain connected to injected providers", () => {
  const liveFlow = read("src/components/wallet/live-payment-flow.tsx");
  const bridgeRecovery = read("src/lib/payments/circle-bridge-recovery.ts");
  const packageJson = JSON.parse(read("package.json"));

  assert.match(liveFlow, /executeCircleBridgeAfterFreshReservation/);
  assert.match(liveFlow, /createViemAdapterFromProvider/);
  assert.match(liveFlow, /new AppKit\(\)/);
  assert.match(liveFlow, /data\.settled \|\| data\.attempt\?\.status === "SUCCESS"/);
  assert.match(liveFlow, /Payment complete & verified/);
  assert.match(bridgeRecovery, /BridgeResult/);
  assert.ok(packageJson.dependencies["@circle-fin/app-kit"]);
  assert.ok(packageJson.dependencies["@circle-fin/adapter-viem-v2"]);
});

test("merchant external wallet persists normalized networks only to its owner's profile", async () => {
  const fixture = profileFixture();
  const address = "0x1111111111111111111111111111111111111111";
  const result = await fixture.save(address, [" Base-Sepolia ", "arbitrum-sepolia", "base-sepolia"]);
  assert.equal(result.error, undefined);
  assert.equal(fixture.writes.length, 1);
  assert.deepEqual(fixture.writes[0], { business_name: "Merchant", receiving_address: address,
    receiving_network: "base-sepolia", receiving_networks: ["base-sepolia", "arbitrum-sepolia"] });
});
