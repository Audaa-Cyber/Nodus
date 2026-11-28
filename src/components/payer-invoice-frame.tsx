"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { InvoiceWalletCheckoutProps } from "@/components/wallet/invoice-wallet-checkout";
import { LazyInvoiceWalletCheckout } from "@/components/wallet/lazy-wallet-checkout";

declare global {
  interface Window {
    html2canvas?: (element: HTMLElement, options?: Record<string, unknown>) => Promise<HTMLCanvasElement>;
  }
}

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));
const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

async function loadHtml2Canvas() {
  if (window.html2canvas) return window.html2canvas;
  const existing = document.querySelector<HTMLScriptElement>("script[data-nodus-html2canvas]");
  if (existing) {
    await new Promise<void>((resolve, reject) => {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Receipt download could not be prepared.")), { once: true });
    });
  } else {
    await new Promise<void>((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js";
      script.async = true;
      script.dataset.nodusHtml2canvas = "true";
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Receipt download could not be prepared."));
      document.head.appendChild(script);
    });
  }
  if (!window.html2canvas) throw new Error("Receipt download could not be prepared.");
  return window.html2canvas;
}

export function PayerInvoiceFrame({
  children,
  checkout,
  isPaid = false,
  shareToken,
  paidAt,
}: {
  children: ReactNode;
  checkout: InvoiceWalletCheckoutProps | null;
  isPaid?: boolean;
  shareToken?: string;
  paidAt?: string | null;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const [paid, setPaid] = useState(isPaid);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [tearing, setTearing] = useState(false);
  const [falling, setFalling] = useState(false);
  const [downloadError, setDownloadError] = useState("");

  useEffect(() => {
    setPaid(isPaid);
  }, [isPaid]);

  // Reveal the full receipt immediately. The paper window is absolutely
  // positioned, so the stage owns the document flow height. Measuring once and
  // observing later content changes keeps the action button below the receipt
  // without the old 10-step style.height loop (which gated the CTA for ~2.8s).
  useIsomorphicLayoutEffect(() => {
    const paper = paperRef.current;
    const paperWindow = windowRef.current;
    if (!paper || !paperWindow) return;

    const applySize = () => {
      const height = Math.ceil(paper.scrollHeight + 14);
      if (stageRef.current) stageRef.current.style.minHeight = `${Math.max(640, height + 58)}px`;
      paperWindow.style.height = `${height}px`;
    };

    applySize();

    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(applySize);
    observer.observe(paper);
    return () => observer.disconnect();
  }, []);

  const onSettled = useCallback(() => setPaid(true), []);

  async function tearAndDownload() {
    if (!paperRef.current || tearing) return;
    setDownloadError("");
    setTearing(true);
    await wait(750);
    try {
      const capture = await loadHtml2Canvas();
      const canvas = await capture(paperRef.current, {
        backgroundColor: "#fafafa",
        scale: 2,
        logging: false,
        useCORS: true,
        allowTaint: false,
        scrollX: 0,
        scrollY: 0,
      });
      setFalling(true);
      const link = document.createElement("a");
      link.download = `Nodus-Receipt-${(shareToken ?? "payment").slice(0, 12)}.png`;
      link.href = canvas.toDataURL("image/png");
      document.body.appendChild(link);
      link.click();
      link.remove();
      await wait(900);
    } catch (error) {
      setDownloadError(error instanceof Error ? error.message : "The receipt could not be downloaded.");
    } finally {
      setFalling(false);
      setTearing(false);
    }
  }

  return (
    <div className="payer-design">
      <div className="wrap">
        <main className="receipt-print-experience">
          <div className="receipt-printer-stage" ref={stageRef}>
            <div className="receipt-printer-slot receipt-slot-top" aria-hidden="true" />
            <div className={`receipt-paper-window${tearing ? " tearing" : ""}`} ref={windowRef}>
              <div className={`receipt-paper-capture${falling ? " torn-away" : ""}`} ref={paperRef}>
                {children}
                <div className="receipt-paper-torn-edge" aria-hidden="true" />
                {paid && (
                  <div className="receipt-advance-stamp" aria-label="Paid">
                    PAID
                    <small>{paidAt && Number.isFinite(Date.parse(paidAt)) ? new Date(paidAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).toUpperCase() : "VERIFIED"}</small>
                  </div>
                )}
              </div>
              <div className="receipt-tear-perforation" aria-hidden="true" />
              <div className="receipt-tear-rip" aria-hidden="true" />
              <div className="receipt-paper-stub" aria-hidden="true" />
            </div>
            <div className="receipt-printer-slot receipt-slot-bottom" aria-hidden="true" />
          </div>

          {!paid && checkout && (
            <button className="receipt-action-button" type="button" onClick={() => setCheckoutOpen(true)}>
              Pay now
            </button>
          )}
          {paid && (
            <button className="receipt-action-button" type="button" onClick={() => void tearAndDownload()} disabled={tearing}>
              {tearing ? "Preparing receipt…" : "Tear & Download"}
            </button>
          )}
          {downloadError && <p className="receipt-download-error" role="alert">{downloadError}</p>}
          {checkout && checkoutOpen && !paid && (
            <LazyInvoiceWalletCheckout {...checkout} autoOpen onSettled={onSettled} />
          )}
        </main>
      </div>
    </div>
  );
}
