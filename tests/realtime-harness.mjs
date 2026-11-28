import { loadTypeScript } from "./load-typescript.mjs";
import { createHookHarness } from "./hook-harness.mjs";

export async function mountInvoiceProvider(t) {
  const original = { window: globalThis.window, document: globalThis.document,
    setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout };
  const timers = new Map();
  let nextTimer = 1, authChanged, disposed = false;
  const calls = { tokens: [], channels: [], removed: [], refreshes: 0, unsubscribed: 0 };
  const target = { addEventListener() {}, removeEventListener() {} };
  globalThis.window = { ...target, setInterval: () => 1, clearInterval() {} };
  globalThis.document = { ...target, visibilityState: "visible" };
  globalThis.setTimeout = fn => { const id = nextTimer++; timers.set(id, fn); return id; };
  globalThis.clearTimeout = id => timers.delete(id);
  const supabase = {
    auth: {
      getSession: async () => ({ data: { session: { access_token: "token-a" } }, error: null }),
      onAuthStateChange: fn => { authChanged = fn; return { data: { subscription: { unsubscribe() { calls.unsubscribed++; } } } }; },
    },
    realtime: { setAuth: async token => { calls.tokens.push(token); } },
    getChannels: () => [],
    removeChannel: async channel => { calls.removed.push(channel); },
    channel(topic) {
      const channel = { topic, handlers: [],
        on(type, filter, callback) { this.handlers.push({ type, filter, callback }); return this; },
        subscribe(callback) { this.subscription = callback; return this; },
      };
      calls.channels.push(channel); return channel;
    },
  };
  const harness = createHookHarness();
  const { InvoiceRealtimeProvider } = loadTypeScript("src/components/invoice-realtime-provider.tsx", {
    react: harness.hooks,
    "next/navigation": { useRouter: () => ({ refresh() { calls.refreshes++; } }) },
    "@/lib/supabase/client": { getSupabaseBrowserClient: () => supabase },
  });
  const dispose = () => {
    if (disposed) return; disposed = true;
    harness.dispose();
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete globalThis[key]; else globalThis[key] = value;
    }
  };
  t.after(dispose);
  harness.render(InvoiceRealtimeProvider, { businessId: "business-a", userId: "user-a", children: null });
  await harness.flush();
  return { calls, harness, dispose,
    authChanged: (...args) => authChanged(...args),
    flushRefresh() { const callbacks = [...timers.values()]; timers.clear(); callbacks.forEach(fn => fn()); },
  };
}
