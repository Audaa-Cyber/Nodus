const CIRCLE_BRIDGE_CHAINS: Record<number, { chain: string; testnet: boolean }> = {
  1: { chain: "Ethereum", testnet: false },
  8453: { chain: "Base", testnet: false },
  42161: { chain: "Arbitrum", testnet: false },
  10: { chain: "Optimism", testnet: false },
  11155111: { chain: "Ethereum_Sepolia", testnet: true },
  84532: { chain: "Base_Sepolia", testnet: true },
  421614: { chain: "Arbitrum_Sepolia", testnet: true },
  11155420: { chain: "Optimism_Sepolia", testnet: true },
  5042002: { chain: "Arc_Testnet", testnet: true },
};

/** Resolve both reviewed networks before reserving execution; never substitute a chain. */
export function resolveCircleBridgeRoute(sourceChainId: number | undefined, destinationChainId: number | undefined) {
  const source = sourceChainId === undefined ? undefined : CIRCLE_BRIDGE_CHAINS[sourceChainId];
  const destination = destinationChainId === undefined ? undefined : CIRCLE_BRIDGE_CHAINS[destinationChainId];
  if (!source || !destination) {
    throw new Error("unsupported_circle_bridge_chain: The selected network has no Circle bridge mapping.");
  }
  if (sourceChainId === destinationChainId || source.testnet !== destination.testnet) {
    throw new Error("invalid_circle_bridge_route: Circle bridging requires different chains on the same network type.");
  }
  return { sourceChainKey: source.chain, destChainKey: destination.chain };
}
