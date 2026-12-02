"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { InvoiceWalletCheckoutProps } from "@/components/wallet/invoice-wallet-checkout";
import { LazyInvoiceWalletCheckout } from "@/components/wallet/lazy-wallet-checkout";
import { InvoiceRating } from "@/components/invoice-feedback";

declare global {
  interface Window {
    html2canvas?: (element: HTMLElement, options?: Record<string, unknown>) => Promise<HTMLCanvasElement>;
  }
}

const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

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
      script.onerror = () => { script.remove(); reject(new Error("Receipt download could not be prepared.")); };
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
  invoiceNumber,
  reviewUrl,
}: {
  children: ReactNode;
  checkout: InvoiceWalletCheckoutProps | null;
  isPaid?: boolean;
  shareToken?: string;
  paidAt?: string | null;
  invoiceNumber?: string;
  reviewUrl?: string | null;
}) {
  const paperRef = useRef<HTMLDivElement>(null);
  const [paid, setPaid] = useState(isPaid);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [tearing, setTearing] = useState(false);
  const [falling, setFalling] = useState(false);
  const [downloadError, setDownloadError] = useState("");

  useEffect(() => {
    setPaid(isPaid);
  }, [isPaid]);

  const [printed, setPrinted] = useState(false);
  const [copyMessage, setCopyMessage] = useState("");
  const [printRun, setPrintRun] = useState(0);
  const [feedPhase, setFeedPhase] = useState<"reset" | "printing" | "idle">("reset");
  const [feedHeight, setFeedHeight] = useState(0);
  const [torn, setTorn] = useState(false);
  const tearPending = useRef(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  useEffect(() => {
    const paper = paperRef.current;
    if (!paper) return;
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let timer = 0;
    let active = true;
    const measure = () => { if (active) setFeedHeight(paper.scrollHeight + 14); };
    const finish = () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      setFeedPhase("idle");
    };
    if (motion.matches) {
      setFeedPhase("idle");
    } else {
      measure();
      setFeedPhase("reset");
      frame = window.requestAnimationFrame(() => {
        // Commit the collapsed paper before starting a new feed, including reprints.
        void paper.parentElement?.offsetHeight;
        frame = window.requestAnimationFrame(() => {
          measure();
          setFeedPhase("printing");
          timer = window.setTimeout(() => setFeedPhase("idle"), 2800);
        });
      });
    }
    const onMotionChange = () => { if (motion.matches) finish(); };
    motion.addEventListener("change", onMotionChange);
    window.addEventListener("resize", measure);
    void document.fonts?.ready.then(measure);
    return () => {
      active = false;
      window.cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      motion.removeEventListener("change", onMotionChange);
      window.removeEventListener("resize", measure);
    };
  }, [printRun]);

  function printReceipt() {
    setPrinted(true);
    setPrintRun((run) => run + 1);
    window.print();
  }

  async function copyReceipt() {
    try {
      await navigator.clipboard.writeText(paperRef.current?.innerText ?? "");
      setCopyMessage("Receipt copied.");
    } catch {
      setCopyMessage("Could not copy the receipt. Try printing or downloading it instead.");
    }
  }

  const onSettled = useCallback(() => setPaid(true), []);

  async function tearAndDownload() {
    if (!paperRef.current || tearPending.current) return;
    tearPending.current = true;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setFeedHeight(paperRef.current.scrollHeight + 14);
    setDownloadError("");
    setTearing(true);
    try {
      const [, capture] = await Promise.all([wait(reducedMotion ? 0 : 720), loadHtml2Canvas()]);
      if (!mounted.current || !paperRef.current) return;
      const canvas = await capture(paperRef.current, {
        backgroundColor: "#fafafa",
        scale: 2,
        logging: false,
        useCORS: true,
        allowTaint: false,
        scrollX: 0,
        scrollY: 0,
        onclone: (document: Document) => {
          const paper = document.querySelector<HTMLElement>("[data-receipt-paper]");
          if (!paper) return;
          Object.assign(paper.style, { overflow: "visible", transform: "none", animation: "none", transition: "none", opacity: "1" });
          if (paper.parentElement) Object.assign(paper.parentElement.style, { overflow: "visible", height: "auto", opacity: "1" });
          const stamp = paper.querySelector<HTMLElement>(".receipt-advance-stamp");
          if (stamp) Object.assign(stamp.style, { animation: "none", transform: "rotate(-18deg) scale(1)", opacity: "1" });
        },
      });
      if (!mounted.current) return;
      if (!reducedMotion) setFalling(true);
      const link = document.createElement("a");
      link.download = `Nodus-Receipt-${(shareToken ?? "payment").slice(0, 12)}.png`;
      link.href = canvas.toDataURL("image/png");
      document.body.appendChild(link);
      link.click();
      link.remove();
      if (!reducedMotion) {
        await wait(880);
        if (!mounted.current) return;
        setTorn(true);
        await wait(650);
      }
    } catch (error) {
      if (mounted.current) setDownloadError(error instanceof Error ? error.message : "The receipt could not be downloaded.");
    } finally {
      tearPending.current = false;
      if (mounted.current) {
        setFalling(false);
        setTorn(false);
        setTearing(false);
      }
    }
  }

  return (
    <div className="payer-design">
      <div className="wrap">
        <main className="receipt-print-experience">
          <div className="receipt-printer-stage">
            <div className={`receipt-printer-slot receipt-slot-top${feedPhase === "printing" ? " printing" : ""}`} aria-hidden="true" />
            <div className={`receipt-printer-slot receipt-slot-bottom${feedPhase === "printing" ? " printing" : ""}`} aria-hidden="true" />
            <div className={`receipt-paper-window${feedPhase === "reset" ? " feed-reset" : feedPhase === "printing" ? " printing" : ""}${tearing ? " tearing" : ""}${torn ? " torn" : ""}`} style={{ "--receipt-feed-height": `${feedHeight}px` } as CSSProperties}>
              <div className={`receipt-paper-capture${falling ? " torn-away" : ""}`} ref={paperRef} data-receipt-paper>
                {children}
                <div className="receipt-paper-torn-edge" aria-hidden="true" />
                {paid && (
                  <div className="receipt-advance-stamp" aria-label="Paid" key={printRun}>
                    PAID
                    <small>{paidAt && Number.isFinite(Date.parse(paidAt)) ? new Date(paidAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).toUpperCase() : "VERIFIED"}</small>
                  </div>
                )}
              </div>
              <div className="receipt-tear-perforation" aria-hidden="true" />
              <div className="receipt-tear-rip" aria-hidden="true" />
              <div className="receipt-paper-stub" aria-hidden="true" />
            </div>
          </div>

          <div className="receipt-payment-controls">
            {!paid && checkout && !checkoutOpen && (
              <button className="receipt-action-button receipt-pay-button" type="button" onClick={() => setCheckoutOpen(true)}>
                Pay now
              </button>
            )}
            {checkout && checkoutOpen && !paid && (
              <LazyInvoiceWalletCheckout {...checkout} autoOpen onSettled={onSettled} />
            )}
          </div>
          <div className="receipt-controls" aria-label="Receipt controls">
            <button className="receipt-action-button" type="button" onClick={printReceipt} disabled={tearing}>{printed ? "Re-print receipt" : "Print receipt"}</button>
            <button className="receipt-action-button" type="button" onClick={() => void tearAndDownload()} disabled={tearing}>
              {tearing ? "Preparing receipt…" : "Tear & Download"}
            </button>
            <button className="receipt-action-button" type="button" onClick={() => void copyReceipt()} disabled={tearing}>Copy receipt</button>
          </div>
          {copyMessage && <p className="receipt-control-message" role="status">{copyMessage}</p>}
          {downloadError && <p className="receipt-download-error" role="alert">{downloadError}</p>}
          {paid && <InvoiceRating shareToken={shareToken} invoiceNumber={invoiceNumber ?? ""} reviewUrl={reviewUrl} />}
        </main>
      </div>
    </div>
  );
}
