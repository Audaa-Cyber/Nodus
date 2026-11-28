import { defineChain } from "viem";

export const mainnet = defineChain({
  id: 1,
  name: "Ethereum",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: ["https://cloudflare-eth.com"] } },
  blockExplorers: { default: { name: "Etherscan", url: "https://etherscan.io" } },
});
export const arbitrum = defineChain({
  id: 42161,
  name: "Arbitrum One",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: ["https://arb1.arbitrum.io/rpc"] } },
  blockExplorers: { default: { name: "Arbiscan", url: "https://arbiscan.io" } },
});
export const base = defineChain({
  id: 8453,
  name: "Base",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: ["https://mainnet.base.org"] } },
  blockExplorers: { default: { name: "Basescan", url: "https://basescan.org" } },
});
export const optimism = defineChain({
  id: 10,
  name: "OP Mainnet",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: ["https://mainnet.optimism.io"] } },
  blockExplorers: { default: { name: "Etherscan", url: "https://optimistic.etherscan.io" } },
});
export const polygon = defineChain({
  id: 137,
  name: "Polygon",
  nativeCurrency: { name: "POL", symbol: "POL", decimals: 18 },
  rpcUrls: { default: { http: ["https://polygon-rpc.com"] } },
  blockExplorers: { default: { name: "PolygonScan", url: "https://polygonscan.com" } },
});
export const bsc = defineChain({
  id: 56,
  name: "BNB Smart Chain",
  nativeCurrency: { name: "BNB", symbol: "BNB", decimals: 18 },
  rpcUrls: { default: { http: ["https://bsc-dataseed.binance.org"] } },
  blockExplorers: { default: { name: "BscScan", url: "https://bscscan.com" } },
});
export const avalanche = defineChain({
  id: 43114,
  name: "Avalanche C-Chain",
  nativeCurrency: { name: "Avalanche", symbol: "AVAX", decimals: 18 },
  rpcUrls: { default: { http: ["https://api.avax.network/ext/bc/C/rpc"] } },
  blockExplorers: { default: { name: "SnowTrace", url: "https://snowtrace.io" } },
});
export const sepoliaChain = defineChain({
  id: 11155111,
  name: "Sepolia",
  nativeCurrency: { name: "Sepolia Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: ["https://rpc.sepolia.org"] } },
  blockExplorers: { default: { name: "Etherscan", url: "https://sepolia.etherscan.io" } },
});
export const baseSepoliaChain = defineChain({
  id: 84532,
  name: "Base Sepolia",
  nativeCurrency: { name: "Sepolia Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: ["https://sepolia.base.org"] } },
  blockExplorers: { default: { name: "Basescan", url: "https://sepolia.basescan.org" } },
});
export const arbitrumSepoliaChain = defineChain({
  id: 421614,
  name: "Arbitrum Sepolia",
  nativeCurrency: { name: "Sepolia Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: ["https://sepolia-rollup.arbitrum.io/rpc"] } },
  blockExplorers: { default: { name: "Arbiscan", url: "https://sepolia.arbiscan.io" } },
});
export const arcTestnetChain = defineChain({
  id: 5042002,
  name: "Arc Testnet",
  nativeCurrency: { name: "USDC", symbol: "USDC", decimals: 18 },
  rpcUrls: { default: { http: ["https://rpc.testnet.arc.network"] } },
  blockExplorers: { default: { name: "ArcScan", url: "https://testnet.arcscan.app" } },
});
export const optimismSepoliaChain = defineChain({
  id: 11155420,
  name: "Optimism Sepolia",
  nativeCurrency: { name: "Sepolia Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: ["https://sepolia.optimism.io"] } },
  blockExplorers: { default: { name: "Etherscan", url: "https://sepolia-optimism.etherscan.io" } },
});

export const evmWalletChains = [
  mainnet,
  arbitrum,
  base,
  optimism,
  polygon,
  bsc,
  avalanche,
  sepoliaChain,
  baseSepoliaChain,
  arbitrumSepoliaChain,
  optimismSepoliaChain,
  arcTestnetChain,
] as const;

// Circle checkout currently supports CCTP USDC across these EVM testnets.
export const circleTestnetUsdcNetworks = [
  { key: "sepolia", label: "Ethereum Sepolia", chainId: sepoliaChain.id },
  { key: "base-sepolia", label: "Base Sepolia", chainId: baseSepoliaChain.id },
  { key: "arbitrum-sepolia", label: "Arbitrum Sepolia", chainId: arbitrumSepoliaChain.id },
  { key: "optimism-sepolia", label: "Optimism Sepolia", chainId: optimismSepoliaChain.id },
  { key: "arc-testnet", label: "Arc Testnet", chainId: arcTestnetChain.id },
] as const;

export function getCircleTestnetUsdcNetworkForChainId(chainId: number | undefined) {
  if (chainId === undefined) return undefined;
  return circleTestnetUsdcNetworks.find((network) => network.chainId === chainId);
}

export function resolveCheckoutSource(chainId: number | undefined, destination?: string | null) {
  return getCircleTestnetUsdcNetworkForChainId(chainId)
    ?? circleTestnetUsdcNetworks.find((network) => network.chainId === getWalletNetwork(destination ?? "")?.chainId)
    ?? circleTestnetUsdcNetworks[1];
}

export function isSamePaymentChain(source: string, destination: string): boolean {
  const sourceId = getWalletNetwork(source)?.chainId;
  return sourceId !== undefined && sourceId === getWalletNetwork(destination)?.chainId;
}

export type WalletNetwork = {
  key: string;
  label: string;
  family: "evm" | "solana";
  chainId?: number;
};

const walletNetworkMap: Record<string, WalletNetwork> = {
  eth: { key: "ethereum", label: "Ethereum", family: "evm", chainId: mainnet.id },
  ethereum: { key: "ethereum", label: "Ethereum", family: "evm", chainId: mainnet.id },
  arb: { key: "arbitrum", label: "Arbitrum", family: "evm", chainId: arbitrum.id },
  arbitrum: { key: "arbitrum", label: "Arbitrum", family: "evm", chainId: arbitrum.id },
  base: { key: "base", label: "Base", family: "evm", chainId: base.id },
  op: { key: "optimism", label: "Optimism", family: "evm", chainId: optimism.id },
  optimism: { key: "optimism", label: "Optimism", family: "evm", chainId: optimism.id },
  pol: { key: "polygon", label: "Polygon", family: "evm", chainId: polygon.id },
  polygon: { key: "polygon", label: "Polygon", family: "evm", chainId: polygon.id },
  bsc: { key: "bsc", label: "BNB Smart Chain", family: "evm", chainId: bsc.id },
  avax: { key: "avalanche", label: "Avalanche", family: "evm", chainId: avalanche.id },
  avalanche: { key: "avalanche", label: "Avalanche", family: "evm", chainId: avalanche.id },
  sol: { key: "solana", label: "Solana", family: "solana" },
  solana: { key: "solana", label: "Solana", family: "solana" },
  sepolia: { key: "sepolia", label: "Sepolia", family: "evm", chainId: sepoliaChain.id },
  "base-sepolia": { key: "base-sepolia", label: "Base Sepolia", family: "evm", chainId: baseSepoliaChain.id },
  "arbitrum-sepolia": { key: "arbitrum-sepolia", label: "Arbitrum Sepolia", family: "evm", chainId: arbitrumSepoliaChain.id },
  "optimism-sepolia": { key: "optimism-sepolia", label: "Optimism Sepolia", family: "evm", chainId: optimismSepoliaChain.id },
  "arc-testnet": { key: "arc-testnet", label: "Arc Testnet", family: "evm", chainId: arcTestnetChain.id },
  arc: { key: "arc-testnet", label: "Arc Testnet", family: "evm", chainId: arcTestnetChain.id },
  arc_testnet: { key: "arc-testnet", label: "Arc Testnet", family: "evm", chainId: arcTestnetChain.id },
};

export function getWalletNetwork(blockchain: string): WalletNetwork | undefined {
  return walletNetworkMap[blockchain.trim().toLowerCase()];
}

export function formatNetworkLabel(
  networkKey: string | null | undefined,
  fallback = "Arbitrum Sepolia",
): string {
  if (!networkKey) return fallback;
  const known = getWalletNetwork(networkKey);
  if (known) return known.label;
  const lower = networkKey.trim().toLowerCase();
  if (lower.includes("arbitrum")) return "Arbitrum Sepolia";
  if (lower.includes("base")) return "Base Sepolia";
  return networkKey;
}

export type ShortenHexOptions = {
  prefix?: number;
  suffix?: number;
  minLength?: number;
  fallback?: string;
  ellipsis?: "…" | "...";
};

export function shortenHex(
  value: string | null | undefined,
  options: ShortenHexOptions = {},
): string {
  const {
    prefix = 8,
    suffix = 6,
    minLength = 18,
    fallback = "",
    ellipsis = "…",
  } = options;
  if (!value) return fallback;
  if (value.length <= minLength) return value;
  return `${value.slice(0, prefix)}${ellipsis}${suffix ? value.slice(-suffix) : ""}`;
}

export function getEvmWalletNetwork(chainId: number | undefined): WalletNetwork | undefined {
  if (chainId === undefined) return undefined;
  return Object.values(walletNetworkMap).find(
    (network) => network.family === "evm" && network.chainId === chainId,
  );
}

export const DEFAULT_RECOMMENDED_CHAIN_ID = baseSepoliaChain.id; // 84532 (Base Sepolia)
export const DEFAULT_RECOMMENDED_CHAIN_NAME = "Base Sepolia";

export function isSupportedEvmChain(chainId: number | undefined): boolean {
  if (chainId === undefined) return false;
  return evmWalletChains.some((chain) => chain.id === chainId);
}

export function getRecommendedEvmChain(preferredKey?: string | null): { id: number; name: string } {
  if (preferredKey) {
    const net = getWalletNetwork(preferredKey);
    if (net?.family === "evm" && net.chainId) {
      const match = evmWalletChains.find((c) => c.id === net.chainId);
      if (match) return { id: match.id, name: match.name };
    }
  }
  return { id: baseSepoliaChain.id, name: "Base Sepolia" };
}
