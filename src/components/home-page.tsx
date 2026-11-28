import Link from "next/link";
import Image from "next/image";
import {
  ArrowUpRight,
  Check,
  CircleHelp,
  Clock3,
  QrCode,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import DotMatrixHands from "@/components/dot-matrix-hands";
import { HomeNavigation } from "@/components/home-navigation";
import { HomeCheckoutDemo } from "@/components/home-checkout-demo";

export type CmsHomeData = {
  title?: string | null;
  content?: {
    heroTitle?: string;
    heroDescription?: string;
    ctaLabel?: string;
    ctaHref?: string;
    sections?: { eyebrow?: string; title: string; body: string; ctaLabel?: string; ctaHref?: string }[];
  } | null;
};

export function HomePage({ announcementBanner, initialCmsHome }: { announcementBanner?: { enabled: boolean; text: string }; initialCmsHome?: CmsHomeData | null }) {
  const cmsHome = initialCmsHome ?? null;
  const cmsCtaHref = cmsHome?.content?.ctaHref;
  const safeCmsCtaHref = cmsCtaHref && cmsCtaHref.startsWith("/") && !cmsCtaHref.startsWith("//") ? cmsCtaHref : "/login?next=%2Fdashboard";

  return (
    <main>
      {announcementBanner?.enabled && announcementBanner.text.trim() && <div className="cms-announcement-banner">{announcementBanner.text}</div>}
      <section className="hero" id="top">
        <HomeNavigation />

        <div className="hero-copy shell">
          <h1>{cmsHome?.content?.heroTitle ?? cmsHome?.title ?? <>Itemized invoices.<br /><span>Payments made clear.</span></>}</h1>
          <div className="hero-bottom">
            <p className="hero-lede">
              {cmsHome?.content?.heroDescription || "Nodus turns an itemized invoice into a QR checkout. Guests scan, choose a supported stablecoin, and approve payment from their wallet."}
            </p>
            <div className="hero-actions">
              <Link href={safeCmsCtaHref} prefetch={true} className="button button-dark" data-analytics-cta="homepage-primary">{cmsHome?.content?.ctaLabel || "Log in"}</Link>
            </div>
          </div>
        </div>
      </section>

      {Boolean(cmsHome?.content?.sections?.length) && (
        <section className="cms-managed-sections section-pad" aria-label="Additional Nodus information">
          <div className="shell cms-managed-inner">
            {cmsHome?.content?.sections?.map((section, index) => {
              const href = section.ctaHref && section.ctaHref.startsWith("/") && !section.ctaHref.startsWith("//") ? section.ctaHref : null;
              return (
                <article className="cms-managed-item" key={index}>
                  {section.eyebrow && <p className="eyebrow">{section.eyebrow}</p>}
                  <h2>{section.title}</h2>
                  <p>{section.body}</p>
                  {section.ctaLabel && href && <Link className="button button-dark" href={href} data-analytics-cta={`homepage-section-${index + 1}`}>{section.ctaLabel}<ArrowUpRight size={15}/></Link>}
                </article>
              );
            })}
          </div>
        </section>
      )}

      <section className="checkout-section section-pad" id="checkout">
        <div className="shell checkout-layout">
          <div className="checkout-copy">
            <p className="eyebrow">THE CHECKOUT</p>
            <h2>Every item.<br />Every fee.<br /><span>One clear total.</span></h2>
            <p className="section-description">
              Guests see exactly what they are paying for, then choose a supported
              network and approve the transaction in their own wallet.
            </p>
          </div>

          <HomeCheckoutDemo />
        </div>
      </section>

      <section className="statement-section">
        <div className="shell statement-layout">
          <p className="eyebrow">THE LAST PART OF THE EXPERIENCE</p>
          <div>
            <h2>A clear bill is<br />part of the <span>service.</span></h2>
            <p>
              Show guests each item and service charge before they pay. Keep the invoice connected to its payment record, so your team can confirm the outcome without matching separate receipts.
            </p>
          </div>
          <span className="statement-aside" aria-hidden="true">N / 0248</span>
        </div>
      </section>

      <section className="process-section section-pad" id="how-it-works">
        <div className="shell">
          <div className="process-heading">
            <div>
              <p className="eyebrow">HOW IT WORKS</p>
              <h2>From invoice<br /><span>to confirmation.</span></h2>
            </div>
            <p className="section-description">
              Create an itemized invoice, share its QR code, and keep payment status tied to verified settlement.
            </p>
          </div>

          <div className="process-list">
            <article className="process-item">
              <div className="process-visual bill-visual">
                <div className="paper-sheet">
                  <span className="paper-heading" />
                  <span />
                  <span />
                  <span className="paper-short" />
                  <i />
                </div>
              </div>
              <div className="process-content">
                <span className="process-label">INVOICE PREPARATION</span>
                <h3>Create the invoice</h3>
                <p>Add items, quantities, and service charges. The guest sees the full breakdown before paying.</p>
              </div>
            </article>

            <article className="process-item">
              <div className="process-visual qr-visual">
                <div className="qr-frame"><QrCode size={104} strokeWidth={1.1} /></div>
              </div>
              <div className="process-content">
                <span className="process-label">GUEST CHECKOUT</span>
                <h3>Share the QR code</h3>
                <p>The guest scans the invoice, selects an available stablecoin network, and approves from their wallet.</p>
              </div>
            </article>

            <article className="process-item">
              <div className="process-visual verify-visual">
                <div className="verify-mark"><Check size={58} strokeWidth={4.5} /></div>
                <span>SETTLEMENT VERIFIED</span>
              </div>
              <div className="process-content">
                <span className="process-label">PAYMENT STATUS</span>
                <h3>Verify the payment</h3>
                <p>Once connected to a live payment integration, verified settlement can update the invoice and receipt.</p>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="business-section section-pad" id="business">
        <div className="shell business-layout">
          <div className="business-copy">
            <p className="eyebrow">MADE FOR THE COUNTER</p>
            <h2>Give guests a bill<br />they can check.<br /><span>Before they pay.</span></h2>
            <p className="section-description">
              Give your team one place to prepare the bill and give guests a
              direct way to pay. Keep the invoice, payment status, and receipt together.
            </p>
            </div>
          <div className="business-details">
            <div className="detail-row">
              <span><Clock3 size={17} /> A faster handoff</span>
              <p>Guests open the checkout by scanning the invoice QR code.</p>
            </div>
            <div className="detail-row">
              <span><ShieldCheck size={17} /> A clear payment status</span>
              <p>Settlement status, not a screenshot, determines when a bill is paid.</p>
            </div>
            <div className="detail-row">
              <span><Wallet size={17} /> Supported stablecoins</span>
              <p>Let guests choose from the assets and networks your business supports.</p>
            </div>
            <div className="detail-row">
              <span><CircleHelp size={17} /> A receipt that stays connected</span>
              <p>Keep the itemized bill and its payment record together.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="closing-section">
        <div className="shell closing-inner">
          <p className="eyebrow">NODUS CHECKOUT</p>
          <h2>Ready to send<br /><span>your first invoice?</span></h2>
          <div className="closing-bottom">
            <p>Create your business workspace to prepare itemized invoices, share a QR checkout, and track payment status.</p>
            <Link href="/register?mode=signup" className="button button-light" data-analytics-cta="closing-create-account">Create account <ArrowUpRight size={15} strokeWidth={1.7} aria-hidden="true" /></Link>
          </div>
        </div>
      </section>

      <footer className="footer">
        <div className="shell footer-main">
          <div className="footer-brand-block">
            <Link href="#top" className="brand footer-brand">
              <Image src="/logo.svg" alt="Nodus logo" width={331} height={213} style={{ height: "20px", width: "auto", display: "inline-block" }} aria-hidden="true" />
              <span>nodus<span className="brand-period">.</span></span>
            </Link>
            <p>Prepare itemized invoices, share a QR checkout, and keep payment status tied to verified settlement.</p>
          </div>
          <div className="footer-nav-group">
            <span className="footer-label">EXPLORE</span>
            <Link href="#checkout">Checkout demo</Link>
            <Link href="#how-it-works">How it works</Link>
            <Link href="#business">For business</Link>
          </div>
          <div className="footer-nav-group">
            <span className="footer-label">THE PRODUCT</span>
            <Link href="/features">Features</Link>
            <Link href="/faq">FAQs</Link>
            <Link href="/updates">Announcements & changelog</Link>
          </div>
          <div className="footer-nav-group footer-legal-group">
            <span className="footer-label">LEGAL</span>
            <Link href="/privacy" className="footer-legal-link">Privacy</Link>
            <Link href="/terms" className="footer-legal-link">Terms</Link>
          </div>
        </div>
        <div className="shell footer-bottom">
          <span>© {new Date().getFullYear()} Nodus</span>
          <span>Built around a clearer way to pay.</span>
          <Link href="#top">Back to top ↑</Link>
        </div>
        <div className="hands-feature" aria-label="Nodus dot matrix hand animation">
          <div className="hands-feature-inner">
            <DotMatrixHands />
          </div>
        </div>
      </footer>
    </main>
  );
}
