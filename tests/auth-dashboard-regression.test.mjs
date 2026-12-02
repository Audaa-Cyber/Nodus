import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { NextRequest, NextResponse } from "next/server.js";
import { loadTypeScript } from "./load-typescript.mjs";
import ts from "typescript";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("Google OAuth failures remain errors instead of becoming local success", async () => {
  const login = await read("../src/components/executive-login-card.tsx");
  const oauthHandler = login.match(/const handleSocialAuth = async\s*\(\)\s*=>\s*\{([\s\S]*?)\n  \};/);

  assert.ok(oauthHandler, "Google OAuth handler exists");
  assert.match(oauthHandler[1], /signInWithOAuth\(/, "Google uses the Supabase OAuth provider");
  assert.match(oauthHandler[1], /provider: "google"/, "Google provider is selected explicitly");
  assert.doesNotMatch(oauthHandler[1], /triggerAuthSuccess\(/, "OAuth failure cannot synthesize success");
  assert.match(oauthHandler[1], /showStatus\(/, "OAuth failures are shown to the user");
  assert.match(login, /isSignUp \? "Or sign up with" : "Or continue with"/, "Google is offered in both sign-up and sign-in modes");
});

test("login has no local OTP or demo-credential authentication shortcuts", async () => {
  const login = await read("../src/components/executive-login-card.tsx");

  assert.doesNotMatch(
    login,
    /SAMPLE_CODES|triggerAuthSuccess|alex\.morgan@aether\.studio|verifyOtpBtn/,
    "login contains no mock OTP or demo-auth path"
  );
  assert.match(login, /isSignUp \? signUpAction : signInAction/, "all password auth uses server actions");
});

test("dashboard route transitions use the route loader without a second shell overlay", async () => {
  const layout = await read("../src/app/dashboard/layout.tsx");
  const nav = await read("../src/components/dashboard-nav.tsx");
  const logout = await read("../src/components/logout-button.tsx");
  const profile = await read("../src/components/profile-form.tsx");
  const routeLoader = await read("../src/app/dashboard/loading.tsx");

  assert.doesNotMatch(layout, /sectionLoaderOverlay|loader-capsule/, "layout does not add another shell or loader");
  assert.doesNotMatch(nav, /useDashboardLoader|triggerLoader/, "nav does not start a second loader");
  assert.doesNotMatch(logout, /useDashboardLoader|triggerLoader/, "logout does not start a second loader");
  assert.doesNotMatch(profile, /useDashboardLoader|triggerLoader/, "profile save does not start a second loader");
  assert.match(logout, /signOutAction/, "dashboard logout calls the real sign-out action");
  assert.match(routeLoader, /PageLoader/, "Next route boundary keeps the dashboard loader");
});

test("dashboard background canvas is fixed and cannot add document-flow height", async () => {
  const styles = await read("../src/app/globals.css");

  const canvasRule = styles.match(/\.dashboard-executive\s+#dotMatrixCanvas\s*\{[^}]*\}/s)?.[0] ?? "";
  assert.match(canvasRule, /position:\s*fixed/, "dashboard canvas is removed from document flow");
  assert.match(canvasRule, /height:\s*100%/, "dashboard canvas fills the viewport");
});

test("dashboard layout keeps the dashboard free of a second background animation", async () => {
  const layout = await read("../src/app/dashboard/layout.tsx");
  assert.doesNotMatch(layout, /requestAnimationFrame|renderDotMatrix|dotMatrixCanvas/, "dashboard layout does not add a second background effect");
});

test("login canvas stays decorative and respects reduced motion, visibility, and effect cleanup", async () => {
  const login = await read("../src/components/executive-login-card.tsx");
  const styles = await read("../src/app/globals.css");

  assert.match(login, /<canvas[^>]*id="dotMatrixCanvas"[^>]*aria-hidden="true"/);
  const canvasRule = styles.match(/\.login-executive-page #dotMatrixCanvas\s*\{[^}]*\}/s)?.[0] ?? "";
  assert.match(canvasRule, /position:\s*fixed/);
  assert.match(canvasRule, /pointer-events:\s*none/);
  const ast = ts.createSourceFile("login.tsx", login, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let effect;
  function findEffect(node) {
    if (ts.isCallExpression(node) && node.expression.getText(ast) === "useEffect" && node.arguments[0]?.getText(ast).includes("const dotCanvas = dotCanvasRef.current")) effect = node.arguments[0];
    ts.forEachChild(node, findEffect);
  }
  findEffect(ast);
  assert.ok(effect, "canvas effect exists");
  const body = ts.transpileModule(`return (${effect.getText(ast)})();`, { compilerOptions: { target: ts.ScriptTarget.ES2020 } }).outputText;
  for (const reducedMotion of [false, true]) {
    const frames = new Map();
    const windowListeners = new Map();
    const documentListeners = new Map();
    let frameId = 0;
    let draws = 0;
    const canvas = { getContext: () => ({ setTransform() {}, clearRect() { draws++; }, beginPath() {}, arc() {}, fill() {} }) };
    const window = {
      innerWidth: 56, innerHeight: 56, devicePixelRatio: 1,
      matchMedia: () => ({ matches: reducedMotion }),
      addEventListener: (event, callback) => windowListeners.set(event, callback),
      removeEventListener: event => windowListeners.delete(event),
    };
    const document = {
      hidden: false, documentElement: { getAttribute: () => null },
      addEventListener: (event, callback) => documentListeners.set(event, callback),
      removeEventListener: event => documentListeners.delete(event),
    };
    const requestAnimationFrame = callback => { const id = ++frameId; frames.set(id, callback); return id; };
    const cancelAnimationFrame = id => frames.delete(id);
    const cleanup = new Function("dotCanvasRef", "window", "document", "requestAnimationFrame", "cancelAnimationFrame", body)(
      { current: canvas }, window, document, requestAnimationFrame, cancelAnimationFrame,
    );
    assert.equal(frames.size, reducedMotion ? 0 : 1);
    if (reducedMotion) {
      assert.equal(draws, 1, "reduced motion draws a static background");
      windowListeners.get("resize")();
      assert.equal(draws, 2);
      assert.equal(frames.size, 0);
    } else {
      const [id, callback] = [...frames][0];
      frames.delete(id);
      callback(16);
      assert.equal(draws, 1);
      assert.equal(frames.size, 1, "normal motion schedules one next frame");
    }
    document.hidden = true;
    documentListeners.get("visibilitychange")();
    assert.equal(frames.size, 0, "hidden tabs stop animation");
    document.hidden = false;
    documentListeners.get("visibilitychange")();
    assert.equal(frames.size, reducedMotion ? 0 : 1);
    cleanup();
    assert.equal(frames.size, 0);
    assert.equal(windowListeners.size, 0);
    assert.equal(documentListeners.size, 0);
  }
  assert.doesNotMatch(login, /ambient-orb/, "login no longer renders blurred ambient orbs");
  assert.match(login, /className="login-executive-page bg-grid/, "login keeps the static grid background");
  assert.doesNotMatch(styles, /\.login-executive-page \.ambient-orb/, "login orb styles are removed");
  assert.match(styles, /\.login-executive-page \.login-card \{[^}]*background: var\(--card-surface-elevated/, "login card uses a solid elevated surface");
  assert.doesNotMatch(styles, /\.login-executive-page \.login-card \{[^}]*backdrop-filter/, "login card no longer uses backdrop blur");
});

test("auth callback exchanges the code and only redirects to a local destination", async () => {
  const calls = [];
  const { GET } = loadTypeScript("src/app/auth/callback/route.ts", {
    "next/server": { NextResponse },
    "@/lib/supabase/server": { createSupabaseServerClient: async () => ({ auth: {
      exchangeCodeForSession: async code => { calls.push(code); return { error: null }; },
    } }) },
  });
  for (const [next, expected] of [["/dashboard/invoices", "/dashboard/invoices"], ["//evil.example", "/dashboard"], ["https://evil.example", "/dashboard"]]) {
    const response = await GET(new NextRequest(`https://nodus.test/auth/callback?code=valid&next=${encodeURIComponent(next)}`));
    assert.equal(response.headers.get("location"), `https://nodus.test${expected}`);
  }
  assert.deepEqual(calls, ["valid", "valid", "valid"]);
});

test("auth callback returns missing, rejected, and thrown exchanges to login", async () => {
  for (const outcome of ["missing", "rejected", "thrown"]) {
    let calls = 0;
    const { GET } = loadTypeScript("src/app/auth/callback/route.ts", {
      "next/server": { NextResponse },
      "@/lib/supabase/server": { createSupabaseServerClient: async () => ({ auth: {
        exchangeCodeForSession: async () => { calls++; if (outcome === "thrown") throw new Error("auth service unavailable"); return { error: new Error("expired") }; },
      } }) },
    });
    const response = await GET(new NextRequest(`https://nodus.test/auth/callback${outcome === "missing" ? "" : "?code=expired"}`));
    assert.equal(response.headers.get("location"), "https://nodus.test/login?error=auth_failed");
    assert.equal(calls, outcome === "missing" ? 0 : 1);
  }
});

test("middleware recognizes chunked Supabase auth cookies by their sb- prefix", async () => {
  const middlewareCode = await read("../src/middleware.ts");

  assert.match(
    middlewareCode,
    /request\.cookies\.getAll\(\)\.some\(\(cookie\) => cookie\.name\.startsWith\("sb-"\)\)/,
    "middleware must recognize chunked Supabase auth cookies (e.g. sb-*-auth-token.0)"
  );
  assert.match(middlewareCode, /if \(!hasSupabaseCookie\) return response;/, "anonymous requests skip auth refresh");
});


