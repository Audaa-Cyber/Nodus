"use client";

import { useCallback, useRef, useState } from "react";
import { useAccount, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { connectWalletConnectWithRequiredChain, isMobileWalletBrowser, prepareRabbyForWalletConnectRequest, setWalletConnectSessionDefaultChain, walletConnectSessionIncludesChain } from "@/lib/wallet/rabby-mobile-handoff";

export function useCheckoutNetwork() {
  const { connector, address } = useAccount();
  const { connectors, connectAsync } = useConnect();
  const { disconnectAsync } = useDisconnect();
  const { switchChainAsync } = useSwitchChain();
  const [isSwitchingChain, setSwitchingChain] = useState(false);
  const pending = useRef(false);

  const refreshNetwork = useCallback(async () => {
    if (!connector) throw new Error("No connected wallet is available.");
    const chainId = await connector.getChainId();
    connector.emitter.emit("change", { chainId });
  }, [connector]);

  const switchNetwork = useCallback(async (targetChainId: number, allowReconnect = true) => {
    if (pending.current) throw new Error("A network change is already pending. Confirm it in your wallet.");
    if (!connector) throw new Error("No connected wallet is available to switch networks.");
    pending.current = true;
    setSwitchingChain(true);
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    try {
      let activeConnector = connector;
      if (connector.id === "walletConnect" && isMobileWalletBrowser()) {
        const approved = await walletConnectSessionIncludesChain(connector, targetChainId, address);
        if (!approved) {
          if (!allowReconnect) throw new Error("Approve the selected network in wallet options before paying.");
          const walletConnectConnector = connectors.find((candidate) => candidate.id === "walletConnect");
          if (!walletConnectConnector) throw new Error("WalletConnect is unavailable. Reconnect your wallet.");
          await disconnectAsync({ connector });
          const onMessage = (event: { type: string; data?: unknown }) => {
            if (event.type === "display_uri" && typeof event.data === "string") {
              window.location.assign(`rabby://wc?uri=${encodeURIComponent(event.data)}`);
            }
          };
          walletConnectConnector.emitter.on("message", onMessage);
          try {
            const result = await connectWalletConnectWithRequiredChain(walletConnectConnector, targetChainId,
              () => connectAsync({ connector: walletConnectConnector }));
            if (!await setWalletConnectSessionDefaultChain(walletConnectConnector, targetChainId, result.accounts[0])) {
              throw new Error("The selected network was not approved. Reconnect and approve that network to continue.");
            }
            activeConnector = walletConnectConnector;
          } finally {
            walletConnectConnector.emitter.off("message", onMessage);
          }
        } else if (!await setWalletConnectSessionDefaultChain(connector, targetChainId, address)) {
          throw new Error("The WalletConnect session could not select this network. Reconnect and approve it.");
        }
      } else if (await connector.getChainId() !== targetChainId) {
        prepareRabbyForWalletConnectRequest(connector.id);
        await Promise.race([
          switchChainAsync({ chainId: targetChainId, connector }),
          new Promise<never>((_resolve, reject) => {
            timeoutId = setTimeout(() => reject(new Error("The wallet did not confirm the network change in time. Switch in your wallet, then refresh the wallet network.")), 15_000);
          }),
        ]);
      }
      const chainId = await activeConnector.getChainId();
      if (chainId !== targetChainId) throw new Error("The wallet is still on another network. Switch in your wallet and retry.");
      activeConnector.emitter.emit("change", { chainId });
    } catch (error) {
      if (error instanceof Error && /reject|denied|user refused|cancel/i.test(error.message)) {
        throw new Error("The network change was declined in your wallet. Try again, or switch networks in the wallet and retry.");
      }
      throw error;
    } finally {
      if (timeoutId !== undefined) clearTimeout(timeoutId);
      pending.current = false;
      setSwitchingChain(false);
    }
  }, [address, connector, connectors, connectAsync, disconnectAsync, switchChainAsync]);

  return { switchNetwork, refreshNetwork, isSwitchingChain };
}
