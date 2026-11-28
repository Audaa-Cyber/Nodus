import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("homepage CMS content is cached and supplied in the server render", async () => {
  const cms = await read("../src/lib/cms/public.ts");
  const page = await read("../src/app/page.tsx");
  const homePage = await read("../src/components/home-page.tsx");

  assert.match(cms, /import \{ cache \} from "react"/);
  assert.match(cms, /getPublishedCmsDocument = cache\(/);
  assert.match(cms, /getPublicCmsSettings = cache\(/);
  assert.match(page, /Promise\.all\(\[[\s\S]*getPublishedCmsDocument\("homepage"\)[\s\S]*getPublicCmsSettings\(\)[\s\S]*\]\)/);
  assert.match(page, /initialCmsHome=\{initialCmsHome\}/);
  assert.match(homePage, /initialCmsHome/);
  assert.doesNotMatch(homePage, /fetch\("\/api\/cms\/public\/homepage"/);
});

test("shared payment receipts are looked up with the initial parallel RPCs", async () => {
  const paymentPage = await read("../src/app/pay/[token]/page.tsx");
  const initialLookups = paymentPage.match(/const \[\{ data, error \},[\s\S]*?\] = await Promise\.all\(\[([\s\S]*?)\n  \]\);/);

  assert.ok(initialLookups, "initial payment RPC batch exists");
  assert.match(initialLookups[1], /lookup_shared_payment_receipts/);
  assert.doesNotMatch(paymentPage, /const \{ data: receipts \} = await supabase\.rpc/);
});

test("dot-matrix circles are batched while animation guards remain in place", async () => {
  const canvas = await read("../src/components/dot-matrix-hands.tsx");

  assert.match(canvas, /new Path2D\(\)/);
  assert.match(canvas, /path\.moveTo\([^\n]*\);\s*path\.arc\(/);
  assert.match(canvas, /ctx\.fill\(alphaPaths\[bucket\]\)/);
  assert.match(canvas, /ctx\.stroke\(alphaPaths\[bucket\]\)/);
  assert.match(canvas, /1000 \/ 30/);
  assert.match(canvas, /new IntersectionObserver/);
  assert.match(canvas, /new ResizeObserver/);
  assert.match(canvas, /visibilitychange/);
  assert.match(canvas, /prefers-reduced-motion: reduce/);
});