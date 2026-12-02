import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import { loadTypeScript } from "./load-typescript.mjs";

const require = createRequire(import.meta.url);
const cache = new Map();
function loadTsx(filename) {
  if (cache.has(filename)) return cache.get(filename);
  const source = fs.readFileSync(filename, "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, esModuleInterop: true } });
  const testModule = { exports: {} };
  const localRequire = (name) => {
    if (name === "next/image") return { __esModule: true, default: (props) => { const imageProps = { ...props }; delete imageProps.unoptimized; return React.createElement("img", imageProps); } };
    if (name.startsWith(".")) return loadTsx(path.resolve(path.dirname(filename), `${name}.tsx`));
    return require(name);
  };
  new Function("require", "module", "exports", outputText)(localRequire, testModule, testModule.exports);
  cache.set(filename, testModule.exports);
  return testModule.exports;
}

const { PayerInvoiceSheet } = loadTsx(path.resolve("src/components/payer-invoice-sheet.tsx"));
const invoice = {
  invoiceNumber: "NOD-42", status: "open", businessName: "Real Merchant", customerName: "Real Customer",
  customerEmail: "customer@example.org", amount: "$150.00", subtotal: "$150.00", tax: "$0.00", taxPercent: "0", discount: "$0.00",
  issueDate: "18 Nov 2026", dueDate: "28 Nov 2026", network: "Base Sepolia", recipient: "0xabcd…1234", escrowContract: "Unavailable",
  items: Array.from({ length: 5 }, (_, index) => ({ description: `Service ${index + 1}`, quantity: 1, unitPriceMinor: 3000, lineTotalMinor: 3000, price: "$30.00", total: "$30.00" })),
};

test("payer sheet renders real invoice data in the compact thermal receipt layout", () => {
  const html = renderToStaticMarkup(React.createElement(PayerInvoiceSheet, invoice));
  assert.match(html, /class="receipt-sheet"/);
  assert.match(html, /class="receipt-header"/);
  assert.match(html, /class="amount-big">\$150\.00</);
  assert.match(html, /class="status-pill">OPEN</);
  assert.equal((html.match(/class="receipt-item"/g) ?? []).length, 5);
  for (let index = 1; index <= 5; index++) assert.ok(html.includes(`Service ${index}`));
  assert.match(html, /Subtotal/);
  assert.match(html, /Discount/);
  assert.match(html, /Tax \(0%\)/);
  assert.match(html, /GRAND TOTAL/);
  assert.match(html, /class="barcode-text">NOD-42</);
  assert.doesNotMatch(html, /<table|<th(?:\s|>)/);
  assert.doesNotMatch(html, /Apex Studio|William Jones|2,200\.00|Arbitrum Sepolia/);
});

test("payer customer and merchant values are escaped and missing dossier fields are not invented", () => {
  const html = renderToStaticMarkup(React.createElement(PayerInvoiceSheet, { ...invoice, customerName: '<script>alert("unsafe")</script>' }));
  assert.ok(html.includes("&lt;script&gt;"));
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /CLIENT: <strong>&lt;script&gt;/);
  assert.ok(html.includes("Real Merchant"));
});

test("missing due date stays unavailable and does not render a fabricated due date", () => {
  const html = renderToStaticMarkup(React.createElement(PayerInvoiceSheet, { ...invoice, dueDate: "—" }));
  assert.match(html, /DATE DUE: <strong>Unavailable<\/strong>/);
});

test("thermal printer controls and responsive dimensions remain present", () => {
  const frame = fs.readFileSync(path.resolve("src/components/payer-invoice-frame.tsx"), "utf8");
  const styles = fs.readFileSync(path.resolve("src/components/designs/payer.css"), "utf8");
  assert.match(frame, /Print receipt/);
  assert.match(frame, /Re-print receipt/);
  assert.match(frame, /Tear &amp; Download|Tear & Download/);
  assert.match(frame, /Copy receipt/);
  assert.match(styles, /receipt-printer-stage[\s\S]*?max-width:\s*380px/);
  assert.match(styles, /receipt-paper-window[\s\S]*?width:\s*300px/);
  assert.match(styles, /@media\s*\(max-width:\s*420px\)[\s\S]*?width:\s*272px/);
});

test("paid invoices receive a five-star rating outside the downloadable receipt paper", () => {
  const InvoiceRating = function InvoiceRating() {};
  const { PayerInvoiceFrame } = loadTypeScript("src/components/payer-invoice-frame.tsx", {
    react: {
      ...React,
      useRef: initial => ({ current: initial }),
      useEffect: () => {},
      useCallback: callback => callback,
      useState: initial => [initial, () => {}],
    },
    "@/components/wallet/lazy-wallet-checkout": { LazyInvoiceWalletCheckout: () => null },
    "@/components/invoice-feedback": { InvoiceRating },
  });
  const descendants = element => !React.isValidElement(element) ? [] : [element, ...React.Children.toArray(element.props.children).flatMap(descendants)];
  const props = { children: React.createElement("article", null, "Receipt paper"), checkout: null, shareToken: "share-123", invoiceNumber: "INV-42", reviewUrl: "https://reviews.example/business" };
  const paid = descendants(PayerInvoiceFrame({ ...props, isPaid: true }));
  const rating = paid.find(element => element.type === InvoiceRating);
  const paper = paid.find(element => element.props.className === "receipt-paper-capture");
  assert.ok(rating);
  assert.deepEqual(rating.props, { shareToken: "share-123", invoiceNumber: "INV-42", reviewUrl: "https://reviews.example/business" });
  assert.equal(descendants(paper).some(element => element.type === InvoiceRating), false);
  assert.equal(descendants(PayerInvoiceFrame(props)).some(element => element.type === InvoiceRating), false);

  const source = fs.readFileSync(path.resolve("src/app/pay/[token]/page.tsx"), "utf8");
  assert.match(source, /invoiceNumber=\{invoice\.invoice_number\} reviewUrl=\{sellerDetails\.reviewUrl\}/);
  const styles = fs.readFileSync(path.resolve("src/components/designs/payer.css"), "utf8");
  assert.match(styles, /:is\(\.receipt-controls,\.receipt-payment-controls,\.dock,\.fb\) \{ width: var\(--receipt-control-width\); max-width: 100%;/);
  assert.match(styles, /\.receipt-print-experience \.fb \{ margin-top: 12px; padding: 14px; border: 1px solid #e2e8f0; border-radius: 10px; background: #fafafa;/);
  assert.match(styles, /\.receipt-print-experience \.fb \.stars button\.on \{ color: #f59e0b;/);
  assert.match(styles, /\.receipt-print-experience \.fb \.lbl \{[^}]*font-size: 12px/);
  assert.match(styles, /\.receipt-print-experience \.fb \.qr \{[^}]*max-width: 100%/);
  assert.match(styles, /:is\(\.receipt-controls,\.receipt-payment-controls,\.receipt-printer-slot[\s\S]*?\.dock,\.ov,\.fb\) \{ display: none !important; \}/);
});

test("printer lips bracket the paper and keep a three-pixel slot gap", () => {
  const frame = fs.readFileSync(path.resolve("src/components/payer-invoice-frame.tsx"), "utf8");
  const styles = fs.readFileSync(path.resolve("src/components/designs/payer.css"), "utf8");
  const stage = frame.slice(frame.indexOf('<div className="receipt-printer-stage">'), frame.indexOf("</div>", frame.indexOf('<div className="receipt-printer-stage">') + 42));
  const topSlot = stage.indexOf("receipt-slot-top");
  const bottomSlot = stage.indexOf("receipt-slot-bottom");
  const paper = stage.indexOf("receipt-paper-window");
  assert.ok(topSlot >= 0 && topSlot < bottomSlot && bottomSlot < paper, "both printer lips precede the receipt window");
  assert.match(styles, /\.receipt-slot-bottom \{ position: relative; top: auto; height: 14px; margin-top: 3px;[^}]*z-index: 50; \}/);
  assert.match(styles, /\.receipt-paper-window \{[^}]*margin-top: -16px;[^}]*z-index: 20; \}/);
  assert.doesNotMatch(styles, /\.receipt-slot-bottom \{[^}]*position: absolute/);
});

test("lazy checkout fallback is a disabled receipt-width control", () => {
  let loading;
  loadTypeScript("src/components/wallet/lazy-wallet-checkout.tsx", {
    "next/dynamic": { __esModule: true, default: (_loader, options) => {
      loading = options.loading;
      return () => null;
    } },
  });
  const html = renderToStaticMarkup(React.createElement(loading));
  assert.match(html, /<button[^>]*class="receipt-action-button receipt-pay-button"[^>]*disabled=""[^>]*aria-busy="true"/);
  assert.match(html, /Loading checkout…/);
  assert.doesNotMatch(html, /wallet-preparation|Loading wallet settlement options/);
});

test("auto-open waits for initial checks and skips options when live review is ready", () => {
  const source = fs.readFileSync(path.resolve("src/components/wallet/invoice-wallet-checkout.tsx"), "utf8");
  const ast = ts.createSourceFile("invoice-wallet-checkout.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let effect;
  function findEffect(node) {
    if (ts.isCallExpression(node) && node.expression.getText(ast) === "useEffect" &&
      node.arguments[0]?.getText(ast).includes("if (!autoOpen || loadingCapabilities || loadingAssets)")) effect = node.arguments[0];
    ts.forEachChild(node, findEffect);
  }
  findEffect(ast);
  assert.ok(effect, "guarded auto-open effect exists");
  const callback = ts.transpileModule(`return (${effect.getText(ast)})();`, { compilerOptions: { target: ts.ScriptTarget.ES2020 } }).outputText;
  function run({ loadingCapabilities, loadingAssets, canRunLiveFlow }) {
    const calls = [];
    new Function("autoOpen", "loadingCapabilities", "loadingAssets", "canRunLiveFlow", "setOptionsOpen", callback)(
      true, loadingCapabilities, loadingAssets, canRunLiveFlow, value => calls.push(value),
    );
    return calls;
  }
  assert.deepEqual(run({ loadingCapabilities: true, loadingAssets: true, canRunLiveFlow: false }), []);
  assert.deepEqual(run({ loadingCapabilities: false, loadingAssets: true, canRunLiveFlow: false }), []);
  assert.deepEqual(run({ loadingCapabilities: false, loadingAssets: false, canRunLiveFlow: true }), [false]);
  assert.deepEqual(run({ loadingCapabilities: false, loadingAssets: false, canRunLiveFlow: false }), [true]);
});

test("opening receipt checkout keeps wallet controls outside the downloaded paper", async () => {
  const paper = { innerText: "Receipt paper", scrollHeight: 400 };
  const refs = [];
  let refCursor = 0;
  const states = [];
  let cursor = 0;
  let captured;
  let downloaded = false;
  const LazyInvoiceWalletCheckout = () => null;
  const { PayerInvoiceFrame } = loadTypeScript("src/components/payer-invoice-frame.tsx", {
    react: {
      ...React,
      useRef: initial => {
        const index = refCursor++;
        return refs[index] ??= { current: index === 0 ? paper : initial };
      },
      useEffect: () => {},
      useCallback: callback => callback,
      useState(initial) {
        const index = cursor++;
        if (!(index in states)) states[index] = initial;
        return [states[index], value => { states[index] = value; }];
      },
    },
    "@/components/wallet/lazy-wallet-checkout": { LazyInvoiceWalletCheckout },
    "@/components/invoice-feedback": { InvoiceRating: () => null },
  });
  const props = { children: React.createElement("article", null, "Receipt paper"), checkout: { shareToken: "receipt-test" } };
  const render = () => { cursor = 0; refCursor = 0; return PayerInvoiceFrame(props); };
  const descendants = element => !React.isValidElement(element) ? [] : [element, ...React.Children.toArray(element.props.children).flatMap(descendants)];
  const initial = descendants(render());
  initial.find(element => element.props.children === "Pay now").props.onClick();
  const opened = descendants(render());
  const capture = opened.find(element => element.props.className === "receipt-paper-capture");
  const controls = opened.find(element => element.props.className === "receipt-payment-controls");
  assert.equal(capture.props.ref.current, paper);
  assert.ok(descendants(controls).some(element => element.type === LazyInvoiceWalletCheckout));
  assert.ok(descendants(capture).some(element => element.props.className === "receipt-paper-torn-edge"));
  assert.equal(descendants(capture).some(element => element.type === LazyInvoiceWalletCheckout || element.type === "button"), false);

  const previousWindow = globalThis.window;
  const previousDocument = globalThis.document;
  let cloneChecked = false;
  globalThis.window = {
    setTimeout: callback => { callback(); return 0; },
    matchMedia: () => ({ matches: false }),
    html2canvas: async (element, options) => {
      captured = element;
      const stamp = { style: {} };
      const clone = { style: {}, parentElement: { style: {} }, querySelector: () => stamp };
      options.onclone({ querySelector: () => clone });
      assert.equal(clone.style.transform, "none");
      assert.equal(clone.parentElement.style.overflow, "visible");
      assert.equal(stamp.style.opacity, "1");
      cloneChecked = true;
      return { toDataURL: () => "data:image/png;base64,receipt" };
    },
  };
  globalThis.document = {
    createElement: () => ({ click() { downloaded = true; }, remove() {} }),
    body: { appendChild() {} },
  };
  try {
    opened.find(element => element.type === "button" && React.Children.toArray(element.props.children).includes("Tear & Download")).props.onClick();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(captured, paper);
    assert.equal(downloaded, true);
    assert.equal(cloneChecked, true);
  } finally {
    if (previousWindow === undefined) delete globalThis.window;
    else globalThis.window = previousWindow;
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
});

test("printer feed measures the paper, stops vibration after 2800ms, and cancels pending work", () => {
  for (const reducedMotion of [false, true]) {
    const previousWindow = globalThis.window;
    const previousDocument = globalThis.document;
    const states = [];
    const refs = [];
    const effects = [];
    const frames = new Map();
    const timers = new Map();
    let stateCursor = 0;
    let refCursor = 0;
    let nextId = 1;
    const paper = { scrollHeight: 500, parentElement: { offsetHeight: 0 } };
    globalThis.window = {
      matchMedia: () => ({ matches: reducedMotion, addEventListener() {}, removeEventListener() {} }),
      requestAnimationFrame(callback) { const id = nextId++; frames.set(id, callback); return id; },
      cancelAnimationFrame: id => frames.delete(id),
      setTimeout(callback, ms) { const id = nextId++; timers.set(id, { callback, ms }); return id; },
      clearTimeout: id => timers.delete(id),
      addEventListener() {}, removeEventListener() {}, print() {},
    };
    globalThis.document = {};
    try {
      const { PayerInvoiceFrame } = loadTypeScript("src/components/payer-invoice-frame.tsx", {
        react: {
          ...React,
          useEffect: callback => effects.push(callback),
          useCallback: callback => callback,
          useRef(initial) { const index = refCursor++; return refs[index] ??= { current: index === 0 ? paper : initial }; },
          useState(initial) {
            const index = stateCursor++;
            if (!(index in states)) states[index] = initial;
            return [states[index], value => { states[index] = typeof value === "function" ? value(states[index]) : value; }];
          },
        },
        "@/components/wallet/lazy-wallet-checkout": { LazyInvoiceWalletCheckout: () => null },
        "@/components/invoice-feedback": { InvoiceRating: () => null },
      });
      const render = () => {
        stateCursor = 0;
        refCursor = 0;
        const tree = PayerInvoiceFrame({ children: "Paper", checkout: null });
        const elements = element => !React.isValidElement(element) ? [] : [element, ...React.Children.toArray(element.props.children).flatMap(elements)];
        return elements(tree).find(element => element.props.className?.startsWith("receipt-paper-window"));
      };
      assert.match(render().props.className, /feed-reset/);
      const cleanups = effects.splice(0).map(effect => effect());
      const flushFrame = () => { const callbacks = [...frames.values()]; frames.clear(); callbacks.forEach(callback => callback()); };
      if (reducedMotion) {
        assert.equal(frames.size, 0);
        assert.equal(timers.size, 0);
        assert.equal(render().props.className, "receipt-paper-window");
      } else {
        flushFrame();
        assert.match(render().props.className, /feed-reset/);
        flushFrame();
        const printing = render();
        assert.match(printing.props.className, /printing/);
        assert.equal(printing.props.style["--receipt-feed-height"], "514px");
        assert.equal([...timers.values()][0].ms, 2800);
        [...timers.values()][0].callback();
        assert.equal(render().props.className, "receipt-paper-window");
      }
      cleanups.forEach(cleanup => cleanup?.());
      assert.equal(frames.size, 0);
      assert.equal(timers.size, 0);
    } finally {
      if (previousWindow === undefined) delete globalThis.window;
      else globalThis.window = previousWindow;
      if (previousDocument === undefined) delete globalThis.document;
      else globalThis.document = previousDocument;
    }
  }
});
