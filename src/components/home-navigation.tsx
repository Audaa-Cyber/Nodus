"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";

export function HomeNavigation() {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);

  return (
    <nav className="nav shell" aria-label="Main navigation">
      <Link href="#top" className="brand" onClick={closeMenu} aria-label="Nodus home">
        <Image src="/logo.svg" alt="Nodus logo" width={331} height={213} style={{ height: "20px", width: "auto", display: "inline-block" }} aria-hidden="true" />
        <span>nodus<span className="brand-period">.</span></span>
      </Link>

      <div id="primary-navigation" className={menuOpen ? "nav-links is-open" : "nav-links"}>
        <Link href="#checkout" onClick={closeMenu}>Checkout demo</Link>
        <Link href="#how-it-works" onClick={closeMenu}>How it works</Link>
        <Link href="#business" onClick={closeMenu}>For business</Link>
        <Link href="/login?next=%2Fdashboard" prefetch={true} className="mobile-business-link" onClick={closeMenu}>Log in</Link>
        <Link href="/register?mode=signup" prefetch={true} className="mobile-business-link" onClick={closeMenu}>Sign up</Link>
      </div>

      <div className="nav-right">
        <Link href="/login?next=%2Fdashboard" prefetch={true} className="nav-login">Log in</Link>
        <Link href="/register?mode=signup" prefetch={true} className="nav-cta nav-register" data-analytics-cta="nav-signup">Sign up</Link>
        <button
          className="menu-toggle"
          type="button"
          aria-label={menuOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={19} /> : <Menu size={19} />}
        </button>
      </div>
    </nav>
  );
}
