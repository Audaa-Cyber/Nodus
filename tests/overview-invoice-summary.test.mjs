import test from "node:test";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const summaryModule = await import("../src/lib/dashboard/invoice-summary.ts");
const today = "2026-11-16";

// Exercise the real Supabase RPC builder; only the external HTTP boundary is replaced.
function database({ fail = false, empty = false, malformed = false } = {}) {
  const requests = [];
  const client = createClient("https://database.example", "test-anon-key", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input, init) => {
        const url = new URL(input);
        const body = init.body ? JSON.parse(String(init.body)) : null;
        requests.push({ url, method: init.method, headers: new Headers(init.headers), body });
        if (fail) return new Response(null, { status: 503 });
        const counts = { total: 1206, paid: 1100, open: 35, overdue: 22, cancelled: 40, draft: 9 };
        const row = empty ? Object.fromEntries(Object.keys(counts).map((key) => [key, 0])) : malformed ? {} : counts;
        return new Response(JSON.stringify(row), {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      },
    },
  });
  return { client, requests };
}

test("Overview reads every invoice status from one RPC and exceeds the 1000-row API cap", async () => {
  assert.equal(typeof summaryModule.getInvoiceSummary, "function", "Overview needs an exact database summary");
  const { client, requests } = database();
  const summary = await summaryModule.getInvoiceSummary(client, "business-a", today);
  assert.deepEqual(summary, { total: 1206, paid: 1100, open: 35, overdue: 22, cancelled: 40, draft: 9 });
  assert.equal(requests.length, 1);
  const [{ url, method, headers, body }] = requests;
  assert.equal(url.pathname, "/rest/v1/rpc/get_invoice_summary");
  assert.equal(method, "POST");
  assert.deepEqual(body, { p_business_id: "business-a", p_today: today });
  assert.equal(headers.get("accept"), "application/vnd.pgrst.object+json");
});

test("Overview shows an error instead of a false zero when the RPC fails", async () => {
  assert.equal(typeof summaryModule.getInvoiceSummary, "function");
  const { client } = database({ fail: true });
  assert.equal(await summaryModule.getInvoiceSummary(client, "business-a", today), null);
});

test("Overview rejects a malformed RPC row instead of presenting fabricated counts", async () => {
  assert.equal(typeof summaryModule.getInvoiceSummary, "function");
  const { client } = database({ malformed: true });
  assert.equal(await summaryModule.getInvoiceSummary(client, "business-a", today), null);
});

test("Overview displays real zero counts for an empty business", async () => {
  assert.equal(typeof summaryModule.getInvoiceSummary, "function");
  const { client } = database({ empty: true });
  assert.deepEqual(await summaryModule.getInvoiceSummary(client, "business-a", today), {
    total: 0, paid: 0, open: 0, overdue: 0, cancelled: 0, draft: 0,
  });
});
