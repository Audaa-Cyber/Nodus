import type { Metadata } from "next";
import "./globals.css";

import { AnalyticsTracker } from "@/components/analytics-tracker";
import "@/components/designs/merchant.css";
import "@/components/designs/payer.css";
import "@/components/designs/scroll.css";
import "@/components/designs/integration.css";
import { Caveat } from "next/font/google";
import { Cormorant_Garamond } from "next/font/google";
import { DM_Mono } from "next/font/google";
import { DM_Sans } from "next/font/google";
import { Inter } from "next/font/google";
import { JetBrains_Mono } from "next/font/google";

export const metadata: Metadata = {
  title: "Nodus — Business payments, made clear",
  description:
    "Create itemized bills, let guests pay by QR code with supported stablecoins, and give every completed payment a clear digital receipt.",
  icons: {
    icon: "/logo.svg",
    shortcut: "/logo.svg",
  },
};

// Google Fonts are downloaded at build time and self-hosted by Next.js. The
// generated families are exposed as CSS variables so no browser request to
// Google Fonts remains.
const dmSans = DM_Sans({ subsets: ["latin"], display: "swap", variable: "--font-next-dm-sans" });
const dmMono = DM_Mono({ subsets: ["latin"], weight: ["400", "500"], style: ["normal"], display: "swap", variable: "--font-next-dm-mono" });
const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-next-inter" });
const caveat = Caveat({ subsets: ["latin"], display: "swap", variable: "--font-next-caveat" });
const cormorantGaramond = Cormorant_Garamond({ subsets: ["latin"], weight: ["500", "600", "700"], display: "swap", variable: "--font-next-cormorant-garamond" });
const jetBrainsMono = JetBrains_Mono({ subsets: ["latin"], display: "swap", variable: "--font-next-jetbrains-mono" });
const fontVariables = [dmSans, dmMono, inter, caveat, cormorantGaramond, jetBrainsMono]
  .map((font) => font.variable)
  .join(" ");

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={fontVariables}>
      <body><AnalyticsTracker />{children}</body>
    </html>
  );
}
