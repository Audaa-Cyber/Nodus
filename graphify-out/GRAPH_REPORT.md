# Graph Report - Nodus  (2026-11-30)

## Corpus Check
- 311 files · ~196,742 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 6 file(s) not represented in the graph (top: (none) 4, .example 1, .toml 1)

## Summary
- 1526 nodes · 3536 edges · 84 communities (59 shown, 25 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 21 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `ffd433cc`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- react
- hashShareToken
- getBusinessContext
- [token]/feedback/route.ts
- dashboard/page.tsx
- public
- 20261119214837_nodus_control_cms_analytics.sql
- ref_node_fs
- cctp-v2-chain.ts
- ref_node_assert
- public.invoices
- env
- live-payment-flow.tsx
- notification-center.tsx
- public.business_profiles
- public.ts
- createCmsServiceClient
- public.payment_attempts
- scroll-motion.ts
- InvoiceWalletCheckoutContent
- networks.ts
- public.near_settlement_outbox
- usdc-live-payment-compatibility.postgres.test.mjs
- 20261119163107_security_hardening_and_fk_indexes.sql
- next
- merchant-design-render.mjs
- PageLoader
- circle-gas-estimation.ts
- dependencies
- circle.ts
- compilerOptions
- solana-wallet-card.tsx
- response.ts
- devDependencies
- receipt/route.ts
- payment-success-card.test.mjs
- app/layout.tsx
- payment-success-card.tsx
- public.submit_shared_invoice_feedback
- server.ts
- database.ts
- payer-design-render.test.mjs
- public.notifications
- 20261106191512_business_management.sql
- same-chain-payment.test.mjs
- invoice-wallet-checkout.tsx
- package.json
- auth.ts
- createPaymentReferenceWriter
- scripts
- status/route.ts
- merchant-nodus-balance.postgres.test.mjs
- env.client.ts
- circle-execution-lock.postgres.test.mjs
- invoice-design-api.test.mjs
- scroll-design-render.test.mjs
- ref_node_crypto
- circle-status-recovery.test.mjs
- start-route.test.mjs
- eslint.config.mjs
- @circle-fin/adapter-viem-v2
- circle-quote-validation.test.mjs
- eslint@^9.17.0
- @types/react@^19.0.7
- tailwindcss
- 20261110100000_circle_execution_one_shot.sql
- postcss.config.mjs

## God Nodes (most connected - your core abstractions)
1. `next` - 93 edges
2. `public.invoices` - 72 edges
3. `public.payment_attempts` - 58 edges
4. `react` - 52 edges
5. `public.business_profiles` - 33 edges
6. `getBusinessContext` - 31 edges
7. `hashShareToken()` - 30 edges
8. `getWalletNetwork()` - 30 edges
9. `public.payment_settlements` - 30 edges
10. `LivePaymentFlow()` - 26 edges

## Surprising Connections (you probably didn't know these)
- `render()` --indirect_call--> `InvoiceSharePanel()`  [INFERRED]
  tests/merchant-design-share-expiry.test.mjs → src/components/invoice-share-panel.tsx
- `render()` --indirect_call--> `PaymentSuccessCard()`  [INFERRED]
  tests/scroll-design-render.test.mjs → src/components/payment-success-card.tsx
- `render()` --indirect_call--> `MerchantPaidSurface()`  [INFERRED]
  tests/merchant-design-render.mjs → src/components/merchant-paid-surface.tsx
- `public.submit_shared_invoice_feedback()` --writes_to--> `target`  [EXTRACTED]
  supabase/migrations/20261118140000_invoice_design_feedback.sql → tsconfig.json
- `createMockQuote()` --calls--> `createIdempotencyKey()`  [EXTRACTED]
  src/components/wallet/invoice-wallet-checkout.tsx → src/lib/idempotency-key.ts

## Import Cycles
- None detected.

## Communities (84 total, 25 thin omitted)

### Community 0 - "react"
Cohesion: 0.06
Nodes (55): react, cancelInvoiceAction(), generateInvoiceShareLinkAction(), InvoiceDetailPage(), ForgotPasswordPage(), AuthUtilityCard(), CancelInvoiceForm(), InvoiceDetailLiveSync() (+47 more)

### Community 1 - "hashShareToken"
Cohesion: 0.13
Nodes (26): server-only, getAppBaseUrl(), isDevelopmentHost(), dynamic, NO_STORE, POST(), dynamic, errorResponse() (+18 more)

### Community 2 - "getBusinessContext"
Cohesion: 0.08
Nodes (39): FormState, saveInvoiceDefaultsAction(), createPayLinkCredentials(), saveInvoiceAction(), updateBusinessProfileAction(), revokeInvoiceShareLinkAction(), dynamic, GET() (+31 more)

### Community 3 - "[token]/feedback/route.ts"
Cohesion: 0.17
Nodes (13): dynamic, GET(), headers, POST(), CustomerFeedback(), InvoiceRating(), messages, Star() (+5 more)

### Community 4 - "dashboard/page.tsx"
Cohesion: 0.08
Nodes (36): lucide-react, DashboardPage(), CopyWalletAddressButton(), MerchantDonutChart(), MerchantDonutChartProps, NetworkDonutChain, NETWORKS, polar() (+28 more)

### Community 5 - "public"
Cohesion: 0.11
Nodes (24): public.record_circle_recovery_progress(), public.mark_circle_execution_started(), public.mark_circle_execution_started(), public.submit_circle_broadcast_references(), public.close_live_attempt(), public.mark_circle_execution_started(), public.record_circle_sdk_progress(), public.requeue_near_settlement_outbox() (+16 more)

### Community 6 - "20261119214837_nodus_control_cms_analytics.sql"
Cohesion: 0.07
Nodes (40): cms_analytics_created_idx, cms_analytics_path_created_idx, cms_analytics_visitor_created_idx, cms_documents_status_kind_idx, cms_revisions_document_created_idx, public.cms_analytics_events, public.cms_documents, public.cms_revisions (+32 more)

### Community 7 - "ref_node_fs"
Cohesion: 0.11
Nodes (18): typescript, loadTypeScript(), load(), require, root, migrationPath, invoice, networks (+10 more)

### Community 8 - "cctp-v2-chain.ts"
Cohesion: 0.12
Nodes (32): addressToBytes32(), asNumber(), CctpSourceDebitVerification, DepositForBurnV2Evidence, hasRequiredConfirmations(), parseCctpV2Message(), ParsedCctpV2Message, readHex() (+24 more)

### Community 9 - "ref_node_assert"
Cohesion: 0.09
Nodes (10): @circle-fin/app-kit, CircleBridgeStepProgress, reservedResponse, baseSepoliaUsdc, clock(), percentageAnimator(), animator(), clock() (+2 more)

### Community 10 - "public.invoices"
Cohesion: 0.11
Nodes (24): public.invoices, invoices_share_token_hash_unique, public.lookup_shared_invoice(), public.create_committed_payment_attempt(), public.create_committed_payment_attempt(), public.expire_abandoned_payment_attempts(), public.update_live_attempt_status(), invoice_enqueue_near_registration (+16 more)

### Community 11 - "env"
Cohesion: 0.06
Nodes (31): concurrency, cancel-in-progress, group, NEXT_PUBLIC_APP_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_WORKOS_REDIRECT_URI, PAYMENT_MODE (+23 more)

### Community 12 - "live-payment-flow.tsx"
Cohesion: 0.15
Nodes (20): getRouteDiscoveryErrorMessage(), isWalletUserRejection(), LivePaymentFlow(), handleAuthorizePayment(), usdcToBaseUnits(), backgroundLocks, lockPayerDialogBackground(), trapPayerDialogFocus() (+12 more)

### Community 13 - "notification-center.tsx"
Cohesion: 0.12
Nodes (22): signOutAction(), DashboardLayout(), DashboardHeader(), DashboardHeaderProps, DashboardNav(), NAV_ITEMS, NavIcon(), NavItem (+14 more)

### Community 14 - "public.business_profiles"
Cohesion: 0.10
Nodes (17): public.business_profiles, payment_receipts_invoice_issued_idx, payment_settlements_invoice_created_idx, public.lookup_shared_payment_receipts(), public.payment_receipts, public.payment_settlements, public.record_payment_reconciliation(), public.merchant_nodus_received_by_chain() (+9 more)

### Community 15 - "public.ts"
Cohesion: 0.06
Nodes (58): FaqPage(), generateMetadata(), revalidate, FaqDetailPage(), generateMetadata(), getDocument(), Params, revalidate (+50 more)

### Community 16 - "createCmsServiceClient"
Cohesion: 0.05
Nodes (61): dynamic, GET(), dynamic, GET(), percentageChange(), POST(), visitorHash(), dynamic (+53 more)

### Community 17 - "public.payment_attempts"
Cohesion: 0.13
Nodes (21): payment_attempts_invoice_created_idx, payment_attempts_one_active_per_invoice, payment_attempts_updated_at, public.advance_mock_payment_attempt(), public.close_live_attempt(), public.create_committed_payment_attempt(), public.create_mock_payment_attempt(), public.get_shared_live_attempt() (+13 more)

### Community 18 - "scroll-motion.ts"
Cohesion: 0.11
Nodes (14): createScrollMotion(), sync(), tick(), ease(), MotionOptions, mountApprovedScroll(), measure(), render() (+6 more)

### Community 19 - "InvoiceWalletCheckoutContent"
Cohesion: 0.19
Nodes (20): wagmi, EvmWalletCard(), connect(), handleSwitchChain(), reconnectWalletConnectForChain(), mobileWalletUrl(), WALLET_CHOICES, WalletChoice (+12 more)

### Community 20 - "networks.ts"
Cohesion: 0.15
Nodes (20): evmConfig, arbitrum, arbitrumSepoliaChain, arcTestnetChain, avalanche, base, baseSepoliaChain, bsc (+12 more)

### Community 21 - "public.near_settlement_outbox"
Cohesion: 0.11
Nodes (16): payment_settlement_enqueue_near, public.block_near_settlement_outbox(), public.claim_near_settlement_outbox(), public.enqueue_verified_near_settlement(), public.finish_near_settlement_outbox(), public.near_settlement_outbox, public.retry_near_settlement_outbox(), payment_settlement_enqueue_near (+8 more)

### Community 22 - "usdc-live-payment-compatibility.postgres.test.mjs"
Cohesion: 0.12
Nodes (5): projectRoot, scriptDirectory, sources, migrationPath, migrationPath

### Community 23 - "20261119163107_security_hardening_and_fk_indexes.sql"
Cohesion: 0.14
Nodes (12): near_settlement_status_projection, public.near_reconciliation_status, public.sync_near_reconciliation_status(), near_reconciliation_status_business_id_idx, near_reconciliation_status_invoice_id_idx, near_settlement_outbox_invoice_id_idx, payment_attempts_business_id_idx, payment_attempts_invoice_business_idx (+4 more)

### Community 24 - "next"
Cohesion: 0.07
Nodes (6): nextConfig, @supabase/ssr@^0.12.7, next, @supabase/ssr, dynamic, config

### Community 25 - "merchant-design-render.mjs"
Cohesion: 0.12
Nodes (18): react-dom@^19.0.0, react-dom, cache, invoice, load(), { MerchantPaidSurface }, props, React (+10 more)

### Community 26 - "PageLoader"
Cohesion: 0.17
Nodes (12): EditInvoiceLoading(), InvoiceDetailLoading(), InvoicesLoading(), NewInvoiceLoading(), DashboardLoading(), SettingsLoading(), LoginLoading(), PublicInvoiceLoading() (+4 more)

### Community 27 - "circle-gas-estimation.ts"
Cohesion: 0.13
Nodes (17): APPROVE_GAS_LIMIT, BASE_SEPOLIA_CHAIN_ID, BASE_SEPOLIA_TOKEN_MESSENGER_WITH_FEES, BASE_SEPOLIA_USDC_ADDRESS, CIRCLE_GAS_ESTIMATE_UNAVAILABLE_MESSAGE, CIRCLE_TESTNET_TOKEN_MESSENGER_WITH_FEES, CircleSourceGasEstimate, ClientQueryResult (+9 more)

### Community 28 - "dependencies"
Cohesion: 0.11
Nodes (19): dependencies, bufferutil@^4.1.0, @circle-fin/app-kit@^1.21.0, lucide-react@^0.468.0, next@^15.1.6, orchill@^0.1.2, qrcode.react@4.2.0, react@^19.0.0 (+11 more)

### Community 29 - "circle.ts"
Cohesion: 0.06
Nodes (54): dynamic, POST(), isIrisMessageBoundToSource(), discoverPaymentRoutes(), invoiceMinorToUsdcBaseUnits(), RouteDiscoveryInput, StandardizedRouteQuote, assetUnitsToInvoiceMinor() (+46 more)

### Community 30 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowImportingTsExtensions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib (+10 more)

### Community 31 - "solana-wallet-card.tsx"
Cohesion: 0.22
Nodes (7): revalidate, SUPPORTED_ASSETS, LivePaymentFlowProps, PaymentRoutesRequest, WalletNetwork, WalletAsset, WalletConnectionSnapshot

### Community 32 - "response.ts"
Cohesion: 0.18
Nodes (13): dynamic, GET(), APP_CONFIG, apiError(), ApiErrorOptions, apiSuccess(), ApiSuccessOptions, createMeta() (+5 more)

### Community 33 - "devDependencies"
Cohesion: 0.12
Nodes (16): devDependencies, autoprefixer@^10.4.20, eslint-config-next@^15.1.6, husky@^9.1.7, lint-staged@^17.6.0, supabase@^3.0.0, @types/node@^22.10.5, @types/react-dom@^19.0.3 (+8 more)

### Community 34 - "receipt/route.ts"
Cohesion: 0.18
Nodes (13): dynamic, formatReceived(), GET(), headers, explorerLink(), formatDesignMoney(), networkLabel(), parseInvoiceItems() (+5 more)

### Community 36 - "app/layout.tsx"
Cohesion: 0.13
Nodes (10): caveat, cormorantGaramond, dmMono, dmSans, fontVariables, inter, jetBrainsMono, metadata (+2 more)

### Community 37 - "payment-success-card.tsx"
Cohesion: 0.13
Nodes (22): displayDate(), dynamic, metadata, PublicInvoicePage(), revalidate, safeFormatMoney(), unavailablePage(), paths (+14 more)

### Community 38 - "public.submit_shared_invoice_feedback"
Cohesion: 0.28
Nodes (6): public.invoice_feedback, public.lookup_shared_invoice_feedback(), public.lookup_shared_invoice_parties(), public.submit_shared_invoice_feedback(), invoice_feedback_business_id_idx, target

### Community 39 - "server.ts"
Cohesion: 0.28
Nodes (9): ALLOWED, dynamic, PATCH(), dynamic, POST(), GET(), safeNextPath(), isValidShareToken() (+1 more)

### Community 40 - "database.ts"
Cohesion: 0.17
Nodes (12): @supabase/supabase-js, InvoiceSummary, CompositeTypes, Constants, Database, DatabaseWithoutInternals, DefaultSchema, Enums (+4 more)

### Community 41 - "payer-design-render.test.mjs"
Cohesion: 0.13
Nodes (10): fontStacks, postcss, require, sources, cache, invoice, loadTsx(), { PayerInvoiceSheet } (+2 more)

### Community 42 - "public.notifications"
Cohesion: 0.24
Nodes (10): notifications_business_created_idx, notifications_invoice_id_idx, notifications_recipient_created_idx, notifications_recipient_unread_idx, notifications_update_guard, on_invoice_paid_notification, public.create_invoice_paid_notification(), public.guard_notification_changes() (+2 more)

### Community 43 - "20261106191512_business_management.sql"
Cohesion: 0.21
Nodes (12): business_profiles_updated_at, invoices_business_created_idx, invoices_business_due_date_idx, invoices_business_status_idx, invoices_status_guard, invoices_updated_at, on_auth_user_created_business, on_auth_user_email_updated (+4 more)

### Community 45 - "invoice-wallet-checkout.tsx"
Cohesion: 0.17
Nodes (14): loadHtml2Canvas(), PayerInvoiceFrame(), tearAndDownload(), wait(), Window, AssetResponse, InvoiceWalletCheckout(), InvoiceWalletCheckoutProps (+6 more)

### Community 46 - "package.json"
Cohesion: 0.15
Nodes (12): utf-8-validate@^6.0.6, postcss@^8.4.49, lint-staged, *.{ts,tsx}, name, postcss, overrides, next (+4 more)

### Community 47 - "auth.ts"
Cohesion: 0.36
Nodes (6): safeDashboardPath(), signInAction(), signUpAction(), LoginPage(), ExecutiveLoginCard(), StatusBanner

### Community 48 - "createPaymentReferenceWriter"
Cohesion: 0.25
Nodes (6): createPaymentReferenceWriter(), persist(), read(), record(), PaymentReferences, ReferenceStorage

### Community 49 - "scripts"
Cohesion: 0.22
Nodes (9): scripts, build, dev, lint, postinstall, prepare, start, test:http-route (+1 more)

### Community 50 - "status/route.ts"
Cohesion: 0.42
Nodes (8): classifyError(), dynamic, GET(), isPendingOrTransientError(), publicAttempt(), saveRecovery(), usdcToUnits(), verifyImmutableAttemptInvoiceBinding()

### Community 51 - "merchant-nodus-balance.postgres.test.mjs"
Cohesion: 0.50
Nodes (7): balanceFor(), cleanup(), createInvoiceAttempt(), createMerchant(), lit(), psql(), settle()

### Community 52 - "env.client.ts"
Cohesion: 0.23
Nodes (12): ResetPasswordPage(), Page(), VerifyEmailPage(), ClientEnv, clientEnv, getClientEnv(), isClientSupabaseConfigured(), isPlaceholderValue() (+4 more)

### Community 53 - "circle-execution-lock.postgres.test.mjs"
Cohesion: 0.36
Nodes (6): circleTestnetUsdc, cleanup(), createAttempt(), psql(), reserveSql(), sqlLiteral()

### Community 54 - "invoice-design-api.test.mjs"
Cohesion: 0.25
Nodes (7): params, require, root, route(), load(), token, ts

### Community 55 - "scroll-design-render.test.mjs"
Cohesion: 0.25
Nodes (8): button(), invoices, loadTypeScript(), motion, nativeRequire, networks, { PaymentSuccessCard }, render()

### Community 56 - "ref_node_crypto"
Cohesion: 0.15
Nodes (8): cleanup(), createFixture(), createNewAttemptSql(), psql(), sqlLiteral(), rpcCalls, rpcResult, token

### Community 57 - "circle-status-recovery.test.mjs"
Cohesion: 0.33
Nodes (5): directFixture(), mockReceipts, resetFixtures(), rpcCalls, token

### Community 58 - "start-route.test.mjs"
Cohesion: 0.32
Nodes (6): context(), invoke(), makeRequest(), rpcCalls, rpcResult, token

### Community 61 - "circle-quote-validation.test.mjs"
Cohesion: 0.33
Nodes (5): arcSource, destination, ethereumSepolia, expiresAt, source

### Community 66 - "tailwindcss"
Cohesion: 0.50
Nodes (3): tailwindcss@^3.4.17, tailwindcss, config

## Knowledge Gaps
- **25 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `react`, `hashShareToken`, `getBusinessContext`, `[token]/feedback/route.ts`, `dashboard/page.tsx`, `ref_node_fs`, `notification-center.tsx`, `public.ts`, `createCmsServiceClient`, `dependencies`, `circle.ts`, `solana-wallet-card.tsx`, `response.ts`, `receipt/route.ts`, `app/layout.tsx`, `payment-success-card.tsx`, `server.ts`, `invoice-wallet-checkout.tsx`, `package.json`, `auth.ts`, `status/route.ts`, `env.client.ts`?**
  _High betweenness centrality (0.226) - this node is a cross-community bridge._
- **Should `react` be split into smaller, more focused modules?**
  _Cohesion score 0.06458941901979877 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `getBusinessContext`, `[token]/feedback/route.ts`, `dashboard/page.tsx`, `live-payment-flow.tsx`, `notification-center.tsx`, `public.ts`, `createCmsServiceClient`, `InvoiceWalletCheckoutContent`, `networks.ts`, `merchant-design-render.mjs`, `dependencies`, `payment-success-card.test.mjs`, `app/layout.tsx`, `payment-success-card.tsx`, `payer-design-render.test.mjs`, `invoice-wallet-checkout.tsx`, `package.json`, `auth.ts`, `env.client.ts`, `scroll-design-render.test.mjs`?**
  _High betweenness centrality (0.105) - this node is a cross-community bridge._
- **Should `hashShareToken` be split into smaller, more focused modules?**
  _Cohesion score 0.12834224598930483 - nodes in this community are weakly interconnected._
- **Why does `scripts` connect `scripts` to `package.json`?**
  _High betweenness centrality (0.019) - this node is a cross-community bridge._
- **Should `getBusinessContext` be split into smaller, more focused modules?**
  _Cohesion score 0.07878787878787878 - nodes in this community are weakly interconnected._
- **Should `dashboard/page.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.07727272727272727 - nodes in this community are weakly interconnected._