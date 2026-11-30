# Graph Report - Nodus  (2026-11-28)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 1512 nodes · 3438 edges · 90 communities (66 shown, 24 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 21 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `c562ae6b`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- react
- ref_node_crypto
- getBusinessContext
- [token]/page.tsx
- dashboard/page.tsx
- public
- 20261119214837_nodus_control_cms_analytics.sql
- studio-dashboard.tsx
- cctp-v2-chain.ts
- ref_node_assert
- public.invoices
- env
- live-payment-flow.tsx
- notification-center.tsx
- public.business_profiles
- getPublishedCmsDocument
- cms/admin.ts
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
- public.ts
- getPublicCmsSettings
- app/layout.tsx
- payment-success-card.tsx
- settlement-policy.ts
- server.ts
- database.ts
- payer-design-render.test.mjs
- public.notifications
- 20261106191512_business_management.sql
- settlement-chain.ts
- invoice-wallet-checkout.tsx
- package.json
- getSupabaseBrowserClient
- createPaymentReferenceWriter
- scripts
- status/route.ts
- content/route.ts
- env.client.ts
- circle-execution-lock.postgres.test.mjs
- invoice-design-api.test.mjs
- scroll-design-render.test.mjs
- backend-remediation.postgres.test.mjs
- circle-status-recovery.test.mjs
- team/route.ts
- eslint.config.mjs
- faq/[...slug]/page.tsx
- circle-quote-validation.test.mjs
- invoice-design-css.test.mjs
- overview-data-motion.test.mjs
- @supabase/ssr
- tailwindcss
- metric-percentage.test.mjs
- overrides
- 20261110100000_circle_execution_one_shot.sql
- @solana/kit-plugin-rpc@^0.23.0
- @walletconnect/ethereum-provider@^2.26.0
- lint-staged@^17.6.0
- postcss.config.mjs

## God Nodes (most connected - your core abstractions)
1. `next` - 90 edges
2. `public.invoices` - 72 edges
3. `public.payment_attempts` - 58 edges
4. `react` - 51 edges
5. `public.business_profiles` - 33 edges
6. `getBusinessContext` - 31 edges
7. `getWalletNetwork()` - 30 edges
8. `public.payment_settlements` - 30 edges
9. `LivePaymentFlow()` - 26 edges
10. `createCmsServiceClient()` - 25 edges

## Surprising Connections (you probably didn't know these)
- `render()` --indirect_call--> `InvoiceSharePanel()`  [INFERRED]
  tests/merchant-design-share-expiry.test.mjs → src/components/invoice-share-panel.tsx
- `render()` --indirect_call--> `PaymentSuccessCard()`  [INFERRED]
  tests/scroll-design-render.test.mjs → src/components/payment-success-card.tsx
- `render()` --indirect_call--> `MerchantPaidSurface()`  [INFERRED]
  tests/merchant-design-render.mjs → src/components/merchant-paid-surface.tsx
- `public.submit_shared_invoice_feedback()` --writes_to--> `target`  [EXTRACTED]
  supabase/migrations/20261118140000_invoice_design_feedback.sql → tsconfig.json
- `explorerLink()` --calls--> `getWalletNetwork()`  [EXTRACTED]
  src/lib/invoice-design.ts → src/lib/wallet/networks.ts

## Import Cycles
- None detected.

## Communities (90 total, 24 thin omitted)

### Community 0 - "react"
Cohesion: 0.06
Nodes (54): react, cancelInvoiceAction(), InvoiceDetailPage(), Page(), CancelInvoiceForm(), InvoiceDetailLiveSync(), InvoiceDetailLiveSyncProps, InvoicePrintButton() (+46 more)

### Community 1 - "ref_node_crypto"
Cohesion: 0.05
Nodes (55): server-only, dynamic, NO_STORE, POST(), dynamic, errorResponse(), NO_STORE_HEADERS, POST() (+47 more)

### Community 2 - "getBusinessContext"
Cohesion: 0.07
Nodes (42): FormState, saveInvoiceDefaultsAction(), createPayLinkCredentials(), saveInvoiceAction(), updateBusinessProfileAction(), generateInvoiceShareLinkAction(), getAppBaseUrl(), isDevelopmentHost() (+34 more)

### Community 3 - "[token]/page.tsx"
Cohesion: 0.06
Nodes (41): dynamic, GET(), headers, POST(), dynamic, formatReceived(), GET(), headers (+33 more)

### Community 4 - "dashboard/page.tsx"
Cohesion: 0.07
Nodes (36): DashboardPage(), CopyWalletAddressButton(), MerchantDonutChart(), MerchantDonutChartProps, NetworkDonutChain, NETWORKS, polar(), BalanceState (+28 more)

### Community 5 - "public"
Cohesion: 0.10
Nodes (25): public.record_circle_recovery_progress(), public.mark_circle_execution_started(), public.mark_circle_execution_started(), public.submit_circle_broadcast_references(), public.close_live_attempt(), public.mark_circle_execution_started(), public.record_circle_sdk_progress(), public.requeue_near_settlement_outbox() (+17 more)

### Community 6 - "20261119214837_nodus_control_cms_analytics.sql"
Cohesion: 0.07
Nodes (40): cms_analytics_created_idx, cms_analytics_path_created_idx, cms_analytics_visitor_created_idx, cms_documents_status_kind_idx, cms_revisions_document_created_idx, public.cms_analytics_events, public.cms_documents, public.cms_revisions (+32 more)

### Community 7 - "studio-dashboard.tsx"
Cohesion: 0.09
Nodes (31): lucide-react, Home(), DotMatrixHands(), fract(), hash(), mixAt(), smooth(), HomeCheckoutDemo() (+23 more)

### Community 8 - "cctp-v2-chain.ts"
Cohesion: 0.12
Nodes (32): addressToBytes32(), asNumber(), CctpSourceDebitVerification, DepositForBurnV2Evidence, hasRequiredConfirmations(), parseCctpV2Message(), ParsedCctpV2Message, readHex() (+24 more)

### Community 9 - "ref_node_assert"
Cohesion: 0.10
Nodes (5): baseSepoliaUsdc, migrationPath, invoiceContext, rpcCalls, token

### Community 10 - "public.invoices"
Cohesion: 0.11
Nodes (24): public.invoices, invoices_share_token_hash_unique, public.lookup_shared_invoice(), public.create_committed_payment_attempt(), public.create_committed_payment_attempt(), public.expire_abandoned_payment_attempts(), public.update_live_attempt_status(), invoice_enqueue_near_registration (+16 more)

### Community 11 - "env"
Cohesion: 0.06
Nodes (31): concurrency, cancel-in-progress, group, NEXT_PUBLIC_APP_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_WORKOS_REDIRECT_URI, PAYMENT_MODE (+23 more)

### Community 12 - "live-payment-flow.tsx"
Cohesion: 0.14
Nodes (22): @circle-fin/app-kit, createMockQuote(), getRouteDiscoveryErrorMessage(), isWalletUserRejection(), LivePaymentFlow(), handleAuthorizePayment(), usdcToBaseUnits(), paymentProgress() (+14 more)

### Community 13 - "notification-center.tsx"
Cohesion: 0.12
Nodes (22): signOutAction(), DashboardLayout(), DashboardHeader(), DashboardHeaderProps, DashboardNav(), NAV_ITEMS, NavIcon(), NavItem (+14 more)

### Community 14 - "public.business_profiles"
Cohesion: 0.10
Nodes (17): public.business_profiles, payment_receipts_invoice_issued_idx, payment_settlements_invoice_created_idx, public.lookup_shared_payment_receipts(), public.payment_receipts, public.payment_settlements, public.record_payment_reconciliation(), public.merchant_nodus_received_by_chain() (+9 more)

### Community 15 - "getPublishedCmsDocument"
Cohesion: 0.12
Nodes (24): FeatureDetailPage(), generateMetadata(), getDocument(), Params, revalidate, generateMetadata(), generateMetadata(), PrivacyPage() (+16 more)

### Community 16 - "cms/admin.ts"
Cohesion: 0.13
Nodes (19): dynamic, GET(), allowedKeys, dynamic, GET(), isRecord(), publicCmsPaths, PUT() (+11 more)

### Community 17 - "public.payment_attempts"
Cohesion: 0.13
Nodes (21): payment_attempts_invoice_created_idx, payment_attempts_one_active_per_invoice, payment_attempts_updated_at, public.advance_mock_payment_attempt(), public.close_live_attempt(), public.create_committed_payment_attempt(), public.create_mock_payment_attempt(), public.get_shared_live_attempt() (+13 more)

### Community 18 - "scroll-motion.ts"
Cohesion: 0.11
Nodes (14): createScrollMotion(), sync(), tick(), ease(), MotionOptions, mountApprovedScroll(), measure(), render() (+6 more)

### Community 19 - "InvoiceWalletCheckoutContent"
Cohesion: 0.21
Nodes (18): EvmWalletCard(), connect(), handleSwitchChain(), reconnectWalletConnectForChain(), mobileWalletUrl(), WALLET_CHOICES, WalletChoice, InvoiceWalletCheckoutContent() (+10 more)

### Community 20 - "networks.ts"
Cohesion: 0.15
Nodes (20): evmConfig, arbitrum, arbitrumSepoliaChain, arcTestnetChain, avalanche, base, baseSepoliaChain, bsc (+12 more)

### Community 21 - "public.near_settlement_outbox"
Cohesion: 0.11
Nodes (16): payment_settlement_enqueue_near, public.block_near_settlement_outbox(), public.claim_near_settlement_outbox(), public.enqueue_verified_near_settlement(), public.finish_near_settlement_outbox(), public.near_settlement_outbox, public.retry_near_settlement_outbox(), payment_settlement_enqueue_near (+8 more)

### Community 22 - "usdc-live-payment-compatibility.postgres.test.mjs"
Cohesion: 0.12
Nodes (6): projectRoot, scriptDirectory, sources, migrationPath, migrationPath, migrationPath

### Community 23 - "20261119163107_security_hardening_and_fk_indexes.sql"
Cohesion: 0.11
Nodes (16): near_settlement_status_projection, public.near_reconciliation_status, public.sync_near_reconciliation_status(), public.invoice_feedback, public.lookup_shared_invoice_feedback(), public.lookup_shared_invoice_parties(), invoice_feedback_business_id_idx, near_reconciliation_status_business_id_idx (+8 more)

### Community 24 - "next"
Cohesion: 0.09
Nodes (3): nextConfig, next, dynamic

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
Cohesion: 0.10
Nodes (20): dependencies, @circle-fin/adapter-viem-v2@^1.20.1, @circle-fin/app-kit@^1.21.0, lucide-react@^0.468.0, next@^15.1.6, orchill@^0.1.2, qrcode.react@4.2.0, react@^19.0.0 (+12 more)

### Community 29 - "circle.ts"
Cohesion: 0.22
Nodes (13): isIrisMessageBoundToSource(), discoverPaymentRoutes(), invoiceMinorToUsdcBaseUnits(), RouteDiscoveryInput, StandardizedRouteQuote, CircleCctpAttestationResult, fetchCircleCctpStatus(), getCircleChain() (+5 more)

### Community 30 - "compilerOptions"
Cohesion: 0.10
Nodes (19): compilerOptions, allowImportingTsExtensions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib (+11 more)

### Community 31 - "solana-wallet-card.tsx"
Cohesion: 0.13
Nodes (12): @solana/kit-plugin-wallet@^0.23.0, @solana/kit-plugin-wallet, revalidate, SUPPORTED_ASSETS, LivePaymentFlowProps, SolanaWalletCard(), SolanaWalletCardContent(), SolanaClient (+4 more)

### Community 32 - "response.ts"
Cohesion: 0.18
Nodes (13): dynamic, GET(), APP_CONFIG, apiError(), ApiErrorOptions, apiSuccess(), ApiSuccessOptions, createMeta() (+5 more)

### Community 33 - "devDependencies"
Cohesion: 0.11
Nodes (18): devDependencies, eslint@^9.17.0, eslint-config-next@^15.1.6, husky@^9.1.7, postcss@^8.4.49, supabase@^3.0.0, @types/node@^22.10.5, @types/react@^19.0.7 (+10 more)

### Community 34 - "public.ts"
Cohesion: 0.17
Nodes (13): dynamic, GET(), dynamic, GET(), percentageChange(), POST(), visitorHash(), createCmsServiceClient() (+5 more)

### Community 35 - "getPublicCmsSettings"
Cohesion: 0.20
Nodes (14): FaqPage(), generateMetadata(), revalidate, FeaturesPage(), generateMetadata(), revalidate, sitemap(), generateMetadata() (+6 more)

### Community 36 - "app/layout.tsx"
Cohesion: 0.13
Nodes (10): caveat, cormorantGaramond, dmMono, dmSans, fontVariables, inter, jetBrainsMono, metadata (+2 more)

### Community 37 - "payment-success-card.tsx"
Cohesion: 0.18
Nodes (14): paths, PayerIcon(), PayerInvoiceSheet(), PayerInvoiceSheetProps, LineItem, PaymentSuccessCard(), downloadOfficialReceipt(), say() (+6 more)

### Community 38 - "settlement-policy.ts"
Cohesion: 0.17
Nodes (16): assetUnitsToInvoiceMinor(), AttemptForSettlement, ClassificationInput, classifySettlement(), DestinationAssetInfo, getOriginalQuote(), InvoiceForSettlement, manualReview() (+8 more)

### Community 39 - "server.ts"
Cohesion: 0.22
Nodes (11): safeDashboardPath(), signInAction(), signUpAction(), ALLOWED, dynamic, PATCH(), dynamic, POST() (+3 more)

### Community 40 - "database.ts"
Cohesion: 0.17
Nodes (12): @supabase/supabase-js@^2.119.0, @supabase/supabase-js, CompositeTypes, Constants, Database, DatabaseWithoutInternals, DefaultSchema, Enums (+4 more)

### Community 41 - "payer-design-render.test.mjs"
Cohesion: 0.16
Nodes (10): typescript, cache, invoice, loadTsx(), { PayerInvoiceSheet }, require, invoice, pageWith() (+2 more)

### Community 42 - "public.notifications"
Cohesion: 0.24
Nodes (10): notifications_business_created_idx, notifications_invoice_id_idx, notifications_recipient_created_idx, notifications_recipient_unread_idx, notifications_update_guard, on_invoice_paid_notification, public.create_invoice_paid_notification(), public.guard_notification_changes() (+2 more)

### Community 43 - "20261106191512_business_management.sql"
Cohesion: 0.21
Nodes (12): business_profiles_updated_at, invoices_business_created_idx, invoices_business_due_date_idx, invoices_business_status_idx, invoices_status_guard, invoices_updated_at, on_auth_user_created_business, on_auth_user_email_updated (+4 more)

### Community 44 - "settlement-chain.ts"
Cohesion: 0.19
Nodes (8): viem, DestinationTransferProof, deadline(), DEFAULT_SETTLEMENT_CONFIRMATIONS, DEFAULT_SETTLEMENT_RPC_URLS, readJsonMap(), transferAbi, verifyEvmDestinationTransfers()

### Community 45 - "invoice-wallet-checkout.tsx"
Cohesion: 0.21
Nodes (11): wagmi, AssetResponse, InvoiceWalletCheckout(), mockTerminalMessages, POPULAR_SYMBOLS, backgroundLocks, lockPayerDialogBackground(), trapPayerDialogFocus() (+3 more)

### Community 46 - "package.json"
Cohesion: 0.17
Nodes (11): bufferutil@^4.1.0, @solana/kit@^8.6.0, autoprefixer@^10.4.20, lint-staged, *.{ts,tsx}, name, private, version (+3 more)

### Community 47 - "getSupabaseBrowserClient"
Cohesion: 0.27
Nodes (7): ResetPasswordPage(), ForgotPasswordPage(), LoginPage(), AuthUtilityCard(), ExecutiveLoginCard(), StatusBanner, getSupabaseBrowserClient()

### Community 48 - "createPaymentReferenceWriter"
Cohesion: 0.25
Nodes (6): createPaymentReferenceWriter(), persist(), read(), record(), PaymentReferences, ReferenceStorage

### Community 49 - "scripts"
Cohesion: 0.22
Nodes (9): scripts, build, dev, lint, postinstall, prepare, start, test:http-route (+1 more)

### Community 50 - "status/route.ts"
Cohesion: 0.42
Nodes (8): classifyError(), dynamic, GET(), isPendingOrTransientError(), publicAttempt(), saveRecovery(), usdcToUnits(), verifyImmutableAttemptInvoiceBinding()

### Community 51 - "content/route.ts"
Cohesion: 0.28
Nodes (8): DELETE(), dynamic, GET(), kinds, POST(), publicCmsPaths, statuses, canManageContent()

### Community 52 - "env.client.ts"
Cohesion: 0.36
Nodes (8): ClientEnv, clientEnv, getClientEnv(), isClientSupabaseConfigured(), isPlaceholderValue(), isValidHttpUrl(), normalizeSupabaseUrl(), PLACEHOLDER_INDICATORS

### Community 53 - "circle-execution-lock.postgres.test.mjs"
Cohesion: 0.36
Nodes (6): circleTestnetUsdc, cleanup(), createAttempt(), psql(), reserveSql(), sqlLiteral()

### Community 54 - "invoice-design-api.test.mjs"
Cohesion: 0.25
Nodes (7): params, require, root, route(), load(), token, ts

### Community 55 - "scroll-design-render.test.mjs"
Cohesion: 0.25
Nodes (8): button(), invoices, loadTypeScript(), motion, nativeRequire, networks, { PaymentSuccessCard }, render()

### Community 56 - "backend-remediation.postgres.test.mjs"
Cohesion: 0.43
Nodes (5): cleanup(), createFixture(), createNewAttemptSql(), psql(), sqlLiteral()

### Community 57 - "circle-status-recovery.test.mjs"
Cohesion: 0.29
Nodes (6): afterTasks, directFixture(), mockReceipts, resetFixtures(), rpcCalls, token

### Community 58 - "team/route.ts"
Cohesion: 0.48
Nodes (6): dynamic, GET(), isUuid(), PATCH(), POST(), canManageAdmins()

### Community 60 - "faq/[...slug]/page.tsx"
Cohesion: 0.47
Nodes (5): FaqDetailPage(), generateMetadata(), getDocument(), Params, revalidate

### Community 61 - "circle-quote-validation.test.mjs"
Cohesion: 0.33
Nodes (5): arcSource, destination, ethereumSepolia, expiresAt, source

### Community 62 - "invoice-design-css.test.mjs"
Cohesion: 0.33
Nodes (4): fontStacks, postcss, require, sources

### Community 63 - "overview-data-motion.test.mjs"
Cohesion: 0.40
Nodes (4): animator(), clock(), classifyVerificationFailure(), isPendingOrTransientError()

### Community 64 - "@supabase/ssr"
Cohesion: 0.40
Nodes (3): @supabase/ssr@^0.12.7, @supabase/ssr, config

### Community 66 - "tailwindcss"
Cohesion: 0.50
Nodes (3): tailwindcss@^3.4.17, tailwindcss, config

### Community 68 - "overrides"
Cohesion: 0.67
Nodes (3): postcss, overrides, next

## Knowledge Gaps
- **24 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `next` connect `next` to `react`, `ref_node_crypto`, `getBusinessContext`, `[token]/page.tsx`, `dashboard/page.tsx`, `studio-dashboard.tsx`, `notification-center.tsx`, `getPublishedCmsDocument`, `cms/admin.ts`, `dependencies`, `solana-wallet-card.tsx`, `response.ts`, `public.ts`, `getPublicCmsSettings`, `app/layout.tsx`, `payment-success-card.tsx`, `server.ts`, `invoice-wallet-checkout.tsx`, `package.json`, `getSupabaseBrowserClient`, `status/route.ts`, `content/route.ts`, `team/route.ts`, `faq/[...slug]/page.tsx`, `@supabase/ssr`?**
  _High betweenness centrality (0.184) - this node is a cross-community bridge._
- **Should `react` be split into smaller, more focused modules?**
  _Cohesion score 0.06394027913015254 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `getBusinessContext`, `[token]/page.tsx`, `dashboard/page.tsx`, `studio-dashboard.tsx`, `live-payment-flow.tsx`, `notification-center.tsx`, `InvoiceWalletCheckoutContent`, `networks.ts`, `merchant-design-render.mjs`, `dependencies`, `solana-wallet-card.tsx`, `public.ts`, `app/layout.tsx`, `payment-success-card.tsx`, `payer-design-render.test.mjs`, `invoice-wallet-checkout.tsx`, `package.json`, `getSupabaseBrowserClient`, `scroll-design-render.test.mjs`?**
  _High betweenness centrality (0.107) - this node is a cross-community bridge._
- **Should `ref_node_crypto` be split into smaller, more focused modules?**
  _Cohesion score 0.0547945205479452 - nodes in this community are weakly interconnected._
- **Why does `devDependencies` connect `devDependencies` to `tailwindcss`, `lint-staged@^17.6.0`, `package.json`?**
  _High betweenness centrality (0.014) - this node is a cross-community bridge._
- **Should `getBusinessContext` be split into smaller, more focused modules?**
  _Cohesion score 0.07364114552893045 - nodes in this community are weakly interconnected._
- **Should `[token]/page.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05928614640048397 - nodes in this community are weakly interconnected._