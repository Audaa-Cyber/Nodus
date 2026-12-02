import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");
const readDir = (path) => readdir(new URL(path, import.meta.url));

test("payer receipt controls remain available while a measured CSS feed replaces the entrance slide", async () => {
  const frame = await read("../src/components/payer-invoice-frame.tsx");
  const css = await read("../src/components/designs/payer.css");

  assert.match(frame, /printed \? "Re-print receipt" : "Print receipt"/);
  assert.doesNotMatch(frame, /for\s*\([^\n]*style\.height/);
  assert.match(frame, /\{\!paid && checkout && !checkoutOpen && \([\s\S]*?Pay now/);
  assert.match(frame, /onClick=\{\(\) => void tearAndDownload\(\)\}[\s\S]*?Tear & Download/);
  assert.match(frame, /receipt-advance-stamp[\s\S]*?PAID/);
  assert.doesNotMatch(frame, /ResizeObserver|style\.height|style\.minHeight/);
  assert.match(frame, /capture\(paperRef\.current,/);
  assert.match(frame, /LazyInvoiceWalletCheckout[\s\S]*onSettled=\{onSettled\}/);

  const paperWindow = css.match(/\.receipt-paper-window \{[^}]+\}/);
  assert.ok(paperWindow, "receipt paper window keeps its sizing rule");
  assert.match(paperWindow[0], /overflow: hidden/);
  assert.match(paperWindow[0], /height: auto/);
  assert.match(paperWindow[0], /position: relative/);

  assert.match(frame, /setFeedHeight\(paper\.scrollHeight \+ 14\)/);
  assert.match(frame, /window\.requestAnimationFrame/);
  assert.match(frame, /setFeedPhase\("idle"\), 2800/);
  assert.match(frame, /setPrintRun\(\(run\) => run \+ 1\)/);
  assert.match(css, /\.receipt-paper-window\.feed-reset \{[^}]*height: 0/);
  assert.match(css, /\.feed-reset \.receipt-paper-capture \{[^}]*translateY\(-100%\)/);
  assert.match(css, /\.receipt-paper-window\.printing \{[^}]*transition: height 2\.6s cubic-bezier\(0\.25, 0\.8, 0\.25, 1\)/);
  assert.match(css, /\.printing \.receipt-paper-capture \{[^}]*transition: transform 2\.6s cubic-bezier\(0\.25, 0\.8, 0\.25, 1\)/);
  assert.match(css, /\.receipt-printer-slot\.printing \{[^}]*slotVibrate 0\.07s linear infinite/);
  assert.match(css, /stampIn 0\.5s cubic-bezier\(0\.34, 1\.56, 0\.64, 1\) 1\.9s forwards/);
  assert.match(css, /paperFall 0\.85s cubic-bezier\(0\.4, 0, 0\.6, 1\) forwards/);
  assert.match(css, /@keyframes paperFall[^\n]*translateY\(420px\) rotate\(8deg\)/);
  assert.doesNotMatch(css, /animation: receipt-feed/);
});

test("homepage marketing content is server-rendered with narrow client islands", async () => {
  const page = await read("../src/app/page.tsx");
  const home = await read("../src/components/home-page.tsx");
  const navigation = await read("../src/components/home-navigation.tsx");
  const checkout = await read("../src/components/home-checkout-demo.tsx");
  const hands = await read("../src/components/dot-matrix-hands.tsx");
  const all = [home, navigation, checkout, hands].join("\n");

  assert.match(page, /<HomePage announcementBanner=\{settings\.announcementBanner\} initialCmsHome=\{initialCmsHome\} \/>/);
  assert.doesNotMatch(home, /^"use client";/m);
  assert.match(home, /import \{ HomeNavigation \} from "@\/components\/home-navigation"/);
  assert.match(home, /import \{ HomeCheckoutDemo \} from "@\/components\/home-checkout-demo"/);
  assert.match(home, /import DotMatrixHands from "@\/components\/dot-matrix-hands"/);
  assert.doesNotMatch(home, /useState|useEffect|useRef/);

  assert.match(navigation, /^"use client";/m);
  assert.match(navigation, /menuOpen/);
  assert.match(navigation, /event\.key === "Escape"/);
  assert.match(navigation, /className="menu-toggle"/);

  assert.match(checkout, /^"use client";/m);
  assert.match(checkout, /className="demo-receipt-card"/);
  assert.match(checkout, /runDemoPayment/);
  assert.match(checkout, /tearDemoReceipt/);
  assert.match(checkout, /downloadReceipt/);
  assert.match(hands, /^"use client";/m);

  for (const marker of [
    "cms-managed-sections",
    "statement-section",
    "process-section",
    "business-section",
    "closing-section",
    "footer-main",
    "hands-feature",
    "data-analytics-cta=\"homepage-primary\"",
    "data-analytics-cta=\"nav-signup\"",
    "data-analytics-cta=\"closing-create-account\"",
    "data-analytics-cta={`homepage-section-${index + 1}`}",
  ]) {
    assert.ok(all.includes(marker), `homepage contract preserves ${marker}`);
  }
});

test("public CMS reads use tagged unstable_cache plus per-request React cache", async () => {
  const cms = await read("../src/lib/cms/public.ts");

  assert.match(cms, /import \{ cache \} from "react"/);
  assert.match(cms, /import \{ unstable_cache \} from "next\/cache"/);
  assert.match(cms, /unstable_cache\([\s\S]*?tags:\s*\["cms-documents"\][\s\S]*?revalidate:\s*300/);
  assert.match(cms, /unstable_cache\([\s\S]*?tags:\s*\["cms-settings"\][\s\S]*?revalidate:\s*300/);
  assert.match(cms, /export const getPublishedCmsDocument = cache\(/);
  assert.match(cms, /export const getPublishedCmsDocuments = cache\(/);
  assert.match(cms, /export const getPublicCmsSettings = cache\(/);
});

test("Studio content and settings mutations invalidate public CMS caches and paths", async () => {
  const content = await read("../src/app/api/studio/content/route.ts");
  const settings = await read("../src/app/api/studio/settings/route.ts");

  assert.match(content, /import \{[^}]*revalidatePath[^}]*revalidateTag[^}]*\} from "next\/cache"/);
  assert.match(content, /export async function POST[\s\S]*?revalidateTag\("cms-documents"\)[\s\S]*?return NextResponse\.json\(\{ ok: true/);
  assert.match(content, /export async function DELETE[\s\S]*?revalidateTag\("cms-documents"\)[\s\S]*?return NextResponse\.json\(\{ ok: true/);
  const expectedPaths = ["/", "/features", "/faq", "/updates", "/privacy", "/terms", "/sitemap.xml"];
  assert.match(content, /const publicCmsPaths = \[[\s\S]*?\] as const/);
  for (const path of expectedPaths) {
    assert.ok(content.includes(`"${path}"`), `content mutation path list includes ${path}`);
  }
  assert.match(content, /for \(const path of publicCmsPaths\) revalidatePath\(path\)/);

  assert.match(settings, /import \{[^}]*revalidatePath[^}]*revalidateTag[^}]*\} from "next\/cache"/);
  assert.match(settings, /export async function PUT[\s\S]*?revalidateTag\("cms-settings"\)[\s\S]*?return NextResponse\.json\(\{ ok: true/);
  assert.match(settings, /const publicCmsPaths = \[[\s\S]*?\] as const/);
  for (const path of expectedPaths) {
    assert.ok(settings.includes(`"${path}"`), `settings mutation path list includes ${path}`);
  }
  assert.match(settings, /for \(const path of publicCmsPaths\) revalidatePath\(path\)/);
});

test("invoice summary is defined as one SECURITY INVOKER RPC with the exact status filters", async () => {
  const migrations = await readDir("../supabase/migrations");
  const files = await Promise.all(migrations.filter((name) => name.endsWith(".sql")).map((name) => read(`../supabase/migrations/${name}`)));
  const migration = files.find((sql) => sql.includes("get_invoice_summary"));

  assert.ok(migration, "a migration defines get_invoice_summary");
  assert.match(migration, /create or replace function public\.get_invoice_summary\(\s*p_business_id uuid,\s*p_today date\s*\)/i);
  assert.match(migration, /security invoker/i);
  assert.match(migration, /count\(\*\) filter \(where business_id = p_business_id\) as total/i);
  assert.match(migration, /count\(\*\) filter \(where business_id = p_business_id and status = 'paid'\) as paid/i);
  assert.match(migration, /count\(\*\) filter \(where business_id = p_business_id and status = 'open' and \(due_date is null or due_date >= p_today\)\) as open/i);
  assert.match(migration, /count\(\*\) filter \(where business_id = p_business_id and status = 'open' and \((?:due_date is null or )?due_date >= p_today\)\) as open/i);
  assert.match(migration, /count\(\*\) filter \(where business_id = p_business_id and \(status = 'overdue' or \(status = 'open' and due_date < p_today\)\)\) as overdue/i);
  assert.match(migration, /count\(\*\) filter \(where business_id = p_business_id and status = 'cancelled'\) as cancelled/i);
  assert.match(migration, /count\(\*\) filter \(where business_id = p_business_id and status = 'draft'\) as draft/i);
  assert.match(migration, /grant execute on function public\.get_invoice_summary\(uuid, date\) to authenticated;/i);

  const databaseTypes = await read("../src/types/database.ts");
  assert.match(databaseTypes, /get_invoice_summary:\s*\{\s*Args:\s*\{\s*p_business_id:\s*string;\s*p_today:\s*string;\s*\}/);
  assert.match(databaseTypes, /total:\s*number;\s*paid:\s*number;\s*open:\s*number;\s*overdue:\s*number;\s*cancelled:\s*number;\s*draft:\s*number/);

  const summary = await read("../src/lib/dashboard/invoice-summary.ts");
  assert.match(summary, /\.rpc\("get_invoice_summary", \{\s*p_business_id:\s*businessId,\s*p_today:\s*today,?\s*\}\)/);
  assert.doesNotMatch(summary, /\.from\("invoices"\)/);
});

test("fonts are self-hosted through next/font and CSS references font variables", async () => {
  const layout = await read("../src/app/layout.tsx");
  const globals = await read("../src/app/globals.css");
  const designs = await Promise.all([
    read("../src/components/designs/merchant.css"),
    read("../src/components/designs/payer.css"),
    read("../src/components/designs/scroll.css"),
    read("../src/components/designs/integration.css"),
  ]);

  assert.doesNotMatch(layout, /fonts\.googleapis\.com|fonts\.gstatic\.com/);
  for (const [importName, variable] of [
    ["DM_Sans", "--font-next-dm-sans"],
    ["DM_Mono", "--font-next-dm-mono"],
    ["Inter", "--font-next-inter"],
    ["Caveat", "--font-next-caveat"],
    ["Cormorant_Garamond", "--font-next-cormorant-garamond"],
    ["JetBrains_Mono", "--font-next-jetbrains-mono"],
  ]) {
    assert.match(layout, new RegExp(`import \\{ ${importName} \\} from "next/font/google"`));
    assert.match(layout, new RegExp(`variable: "${variable}"`));
  }
  assert.match(layout, /<html lang="en" className=\{fontVariables\}>/);
  assert.match(layout, /import "\.\/globals\.css";\n\nimport \{ AnalyticsTracker \}/);
  assert.match(layout, /import "@\/components\/designs\/merchant\.css";\nimport "@\/components\/designs\/payer\.css";\nimport "@\/components\/designs\/scroll\.css";\nimport "@\/components\/designs\/integration\.css";/);

  assert.match(globals, /--font-dm-sans: var\(--font-next-dm-sans/);
  assert.match(globals, /--font-dm-mono: var\(--font-next-dm-mono/);
  assert.match(globals, /--font-inter: var\(--font-next-inter/);
  assert.match(globals, /--font-caveat: var\(--font-next-caveat/);
  assert.match(globals, /--font-cormorant: var\(--font-next-cormorant-garamond/);
  assert.match(globals, /--font-jetbrains: var\(--font-next-jetbrains-mono/);
  assert.doesNotMatch(globals, /fonts\.googleapis\.com|@import url\('https:\/\/fonts/);

  const cssTargets = [globals, ...designs];
  for (const css of cssTargets) {
    assert.doesNotMatch(css, /font-family:\s*'(?:DM Sans|DM Mono|Caveat|Cormorant Garamond|JetBrains Mono)'/);
    assert.doesNotMatch(css, /font-family:\s*Caveat\b/);
    assert.doesNotMatch(css, /font:[^;\n}]*'(?:DM Sans|DM Mono|Caveat|Cormorant Garamond|JetBrains Mono)'/);
    assert.doesNotMatch(css, /font:[^;\n}]*\bInter\b/);
  }
  assert.match(globals, /font-family: var\(--font-jetbrains, var\(--mono, monospace\)\)/);
  assert.match(globals, /font-family: var\(--font-caveat, 'Segoe Print', 'Bradley Hand', cursive\) !important/g);
});
