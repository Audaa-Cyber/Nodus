"use client";

import { useEffect, useRef, useState } from "react";

export function HomeCheckoutDemo() {
  const method = "USDC · Arc Testnet";
  const [paymentState, setPaymentState] = useState<"idle" | "processing" | "paid">("idle");
  const [demoPrinted, setDemoPrinted] = useState(false);
  const [demoTearing, setDemoTearing] = useState(false);
  const items = [
    { id: 1, name: "House espresso", price: 4.5, quantity: 1 },
    { id: 2, name: "Almond croissant", price: 6, quantity: 1 },
    { id: 3, name: "Still water", price: 2.5, quantity: 1 },
  ];
  const paymentTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const tax = subtotal * 0.15;
  const total = subtotal + tax;
  const formatUsd = (amount: number) => "$" + amount.toFixed(2);

  useEffect(() => () => {
    if (paymentTimer.current) clearTimeout(paymentTimer.current);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setDemoPrinted(true), 1750);
    return () => window.clearTimeout(timer);
  }, []);

  const runDemoPayment = () => {
    if (paymentState !== "idle") return;
    setPaymentState("processing");
    paymentTimer.current = setTimeout(() => setPaymentState("paid"), 1900);
  };

  const tearDemoReceipt = () => {
    if (paymentState !== "paid" || demoTearing) return;
    setDemoTearing(true);
    window.setTimeout(() => {
      downloadReceipt();
      setDemoTearing(false);
    }, 720);
  };

  const downloadReceipt = () => {
    const height = 470 + items.length * 34;
    const canvas = document.createElement("canvas");
    canvas.width = 720;
    canvas.height = height * 2;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.scale(2, 2);
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, 360, height);
    context.fillStyle = "#171816";
    context.textAlign = "left";
    context.font = "700 20px Arial";
    context.fillText("PAYMENT RECEIPT", 24, 42);
    context.font = "600 16px Arial";
    context.fillText("Your business", 24, 78);
    context.font = "12px Arial";
    context.save();
    context.translate(300, 78);
    context.rotate(0.22);
    context.strokeStyle = "#555555";
    context.lineWidth = 3;
    context.globalAlpha = 0.8;
    context.beginPath();
    context.ellipse(0, 0, 39, 20, 0, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = "#555555";
    context.font = "800 16px Arial";
    context.textAlign = "center";
    context.fillText("PAID", 0, 5);
    context.restore();
    let y = 108;
    context.strokeStyle = "#d8d8d8";
    context.beginPath(); context.moveTo(24, y); context.lineTo(336, y); context.stroke();
    y += 24;
    context.fillStyle = "#555555";
    context.font = "12px Arial";
    context.textAlign = "left";
    context.fillText("Receipt no.  NODUS-0248", 24, y);
    y += 20;
    context.fillText("Date  " + new Date().toLocaleString(), 24, y);
    y += 20;
    context.fillText("Payment method  " + method, 24, y);
    y += 20;
    context.fillText("Payment status  PAID", 24, y);
    y += 22;
    context.strokeStyle = "#d8d8d8";
    context.beginPath(); context.moveTo(24, y); context.lineTo(336, y); context.stroke();
    y += 24;
    context.fillStyle = "#171816";
    context.font = "12px Arial";
    items.forEach((item) => {
      context.textAlign = "left";
      context.fillText(item.name + " × " + item.quantity, 24, y);
      context.textAlign = "right";
      context.fillText(formatUsd(item.price * item.quantity), 336, y);
      y += 30;
    });
    context.textAlign = "left";
    context.fillText("Subtotal", 24, y);
    context.textAlign = "right";
    context.fillText(formatUsd(subtotal), 336, y);
    y += 30;
    context.fillText("Tax · 15%", 24, y);
    context.textAlign = "right";
    context.fillText(formatUsd(tax), 336, y);
    y += 22;
    context.strokeStyle = "#171816";
    context.beginPath(); context.moveTo(24, y); context.lineTo(336, y); context.stroke();
    y += 32;
    context.font = "700 15px Arial";
    context.textAlign = "left";
    context.fillText("TOTAL PAID", 24, y);
    context.textAlign = "right";
    context.fillText(formatUsd(total) + " USD", 336, y);
    y += 34;
    context.strokeStyle = "#d8d8d8";
    context.beginPath(); context.moveTo(24, y); context.lineTo(336, y); context.stroke();
    y += 24;
    context.fillStyle = "#666666";
    context.font = "11px Arial";
    context.textAlign = "left";
    context.fillText("Transaction reference", 24, y);
    y += 18;
    context.fillStyle = "#171816";
    context.font = "600 12px Arial";
    context.fillText("NODUS-DEMO-0248-7F3A", 24, y);
    y += 36;
    context.fillStyle = "#777777";
    context.font = "12px Arial";
    context.textAlign = "center";
    context.fillText("Thank you for your business.", 180, y);
    y += 18;
    context.font = "10px Arial";
    context.fillText("Simulated payment · No funds were transferred", 180, y);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "nodus-payment-receipt.png";
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, "image/png");
  };

  return (
    <div className="invoice-stage">
      <div className="demo-receipt-card">
        <div className="demo-receipt-heading">
          <span>LIVE CHECKOUT PREVIEW</span>
          <span className="demo-receipt-network">USDC · ARC TESTNET</span>
        </div>
        <div className="demo-printer-wrap">
          <div className="demo-printer-body">
            <div className="demo-printer-mouth"><span /></div>
            <div className={`demo-receipt-feed-window${demoTearing ? " is-tearing" : ""}`}>
              <div className={`demo-receipt-paper${paymentState === "paid" ? " is-paid" : ""}${demoTearing ? " is-falling" : ""}`}>
                {paymentState === "paid" && <div className="demo-receipt-paid-stamp">PAID</div>}
                <div className="demo-receipt-brand">
                  <strong>Your business</strong>
                  <span>PAYMENT RECEIPT</span>
                </div>
                <div className="demo-receipt-meta">
                  <span>INVOICE N° 0248</span>
                  <span>19 NOV 2026 · 10:42</span>
                </div>
                <div className="demo-receipt-rule" />
                {items.map((item) => (
                  <div className="demo-receipt-line" key={item.id}>
                    <span>{item.name} × {item.quantity}</span>
                    <strong>{formatUsd(item.price * item.quantity)}</strong>
                  </div>
                ))}
                <div className="demo-receipt-line"><span>Subtotal</span><strong>{formatUsd(subtotal)}</strong></div>
                <div className="demo-receipt-line"><span>Tax · 15%</span><strong>{formatUsd(tax)}</strong></div>
                <div className="demo-receipt-rule" />
                <div className="demo-receipt-line demo-receipt-total"><strong>TOTAL {paymentState === "paid" ? "PAID" : "DUE"}</strong><strong>{formatUsd(total)} USD</strong></div>
                <div className="demo-receipt-meta demo-receipt-reference">
                  <span>USDC · ARC TESTNET</span>
                  <span>DEMO REFERENCE · NODUS-0248</span>
                </div>
                <p>Thank you for your business.</p>
                <div className="demo-receipt-tear-edge" aria-hidden="true" />
              </div>
            </div>
            <div className="demo-printer-base"><span /></div>
          </div>
        </div>
        <div className="demo-receipt-actions">
          {!demoPrinted ? (
            <span className="demo-printing-label">Printing your invoice…</span>
          ) : paymentState === "idle" ? (
            <button className="demo-receipt-button" type="button" onClick={runDemoPayment}>Pay now · {formatUsd(total)}</button>
          ) : paymentState === "processing" ? (
            <span className="demo-printing-label"><span className="demo-spinner" /> Confirming demo payment…</span>
          ) : (
            <button className="demo-receipt-button" type="button" onClick={tearDemoReceipt} disabled={demoTearing}>
              {demoTearing ? "Preparing receipt…" : "Tear & Download"}
            </button>
          )}
        </div>
        <p className="demo-receipt-disclaimer">Demo only. No wallet is connected and no funds are transferred.</p>
      </div>
      <p className="invoice-note">A receipt prints first. Payment confirmation adds the PAID stamp.</p>
    </div>
  );
}
