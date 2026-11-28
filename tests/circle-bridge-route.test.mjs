import assert from "node:assert/strict";
import test from "node:test";
import { AppKit } from "@circle-fin/app-kit";
import { resolveCircleBridgeRoute } from "../src/lib/payments/circle-bridge-route.ts";

test("Base Sepolia payments select Arc Testnet as the actual Circle destination", () => {
  assert.equal(typeof resolveCircleBridgeRoute, "function");
  assert.deepEqual(resolveCircleBridgeRoute(84532, 5042002), {
    sourceChainKey: "Base_Sepolia", destChainKey: "Arc_Testnet",
  });
});

test("Arc Testnet can also be the Circle source instead of silently becoming Base", () => {
  assert.equal(typeof resolveCircleBridgeRoute, "function");
  assert.deepEqual(resolveCircleBridgeRoute(5042002, 421614), {
    sourceChainKey: "Arc_Testnet", destChainKey: "Arbitrum_Sepolia",
  });
});

test("all supported checkout testnets resolve to the installed Circle chain identifiers", () => {
  assert.equal(typeof resolveCircleBridgeRoute, "function");
  const supported = new Set(new AppKit().getSupportedChains("bridge").map(chain => chain.chain));
  for (const [chainId, expected] of [
    [11155111, "Ethereum_Sepolia"], [84532, "Base_Sepolia"],
    [421614, "Arbitrum_Sepolia"], [11155420, "Optimism_Sepolia"], [5042002, "Arc_Testnet"],
  ]) {
    const destination = chainId === 84532 ? 5042002 : 84532;
    const route = resolveCircleBridgeRoute(chainId, destination);
    assert.equal(route.sourceChainKey, expected);
    assert.ok(supported.has(route.sourceChainKey));
    assert.ok(supported.has(route.destChainKey));
  }
});

test("unknown or missing source and destination chains are rejected before execution", () => {
  assert.equal(typeof resolveCircleBridgeRoute, "function");
  for (const [source, destination] of [[undefined, 5042002], [84532, undefined], [999999, 5042002], [84532, 999999]]) {
    assert.throws(() => resolveCircleBridgeRoute(source, destination), /unsupported_circle_bridge_chain/);
  }
});

test("same-chain and mixed mainnet-testnet bridge routes cannot reach wallet execution", () => {
  assert.equal(typeof resolveCircleBridgeRoute, "function");
  assert.throws(() => resolveCircleBridgeRoute(84532, 84532), /invalid_circle_bridge_route/);
  assert.throws(() => resolveCircleBridgeRoute(8453, 5042002), /invalid_circle_bridge_route/);
});
