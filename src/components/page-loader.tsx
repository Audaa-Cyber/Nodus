"use client";

export type PageLoaderVariant = "fullscreen" | "content" | "inline";

interface PageLoaderProps {
  /**
   * fullscreen: fixed, viewport-anchored overlay (used for standalone routes like /pay/[token]/loading.tsx).
   * content: fills the main content region of the dashboard, keeping the sidebar steady.
   * inline: compact container centered in its parent box (used for Suspense fallbacks inside auth/checkout cards).
   */
  variant?: PageLoaderVariant;
  /** Accessible announcement for screen readers and visible sub-caption, e.g. "Loading invoices". */
  label?: string;
}

/**
 * Calm, lightweight route loader: a restrained spinner plus a monospace label,
 * matching src/app/loading.tsx. No canvas, no pointer tracking, no blur layers.
 *
 * Styles live in src/app/globals.css under the ".page-loader" scope.
 */
export function PageLoader({ variant = "fullscreen", label = "Loading" }: PageLoaderProps) {
  const indicator = (
    <div className="page-loader__indicator">
      <div className="page-loader__spinner" aria-hidden="true" />
      {label && <p className="page-loader__label">{label}</p>}
    </div>
  );

  if (variant === "inline") {
    return (
      <div className="page-loader page-loader--inline" role="status" aria-label={label} aria-live="polite">
        {indicator}
      </div>
    );
  }

  if (variant === "content") {
    return (
      <div className="page-loader page-loader--content" role="status" aria-label={label} aria-live="polite">
        {indicator}
      </div>
    );
  }

  return (
    <div className="page-loader page-loader--fullscreen" role="status" aria-label={label} aria-live="polite">
      {indicator}
    </div>
  );
}
