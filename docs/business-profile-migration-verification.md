# Business profile and invoice migration verification

Date: November 27, 2026

## Resolved failure

The feature branch selected `business_profiles.receiving_networks`, which did not exist in the Supabase project used by localhost (`ctdhilpvwghqfuiskglt`). PostgreSQL returned error 42703, and the dashboard rendered its generic business-profile migration message.

## Applied changes

- Applied and recorded `20261127090000_business_profile_networks_compatibility.sql` in a single transaction.
- Added and backfilled `receiving_networks` from existing receiving destinations.
- Added a trigger to synchronize new multi-network writes and legacy single-network writes.
- Preserved UUID ownership, existing row-level access policies, signup triggers, and legacy payment infrastructure.
- Restored the original filenames of 28 already-applied migrations. Verified their SQL is unchanged.
- After the profile fix, migration status had 29 matching local/remote versions, zero remote-only versions, and 13 older feature migrations pending. The invoice compatibility migration below is now applied; 13 unrelated local feature migrations remain pending.

## Verification

- Before the fix, the regression test reproduced the missing-column failure.
- After the fix, the PostgreSQL integration test passed using only temporary objects and a rolled-back transaction. It covers preservation of existing and unconfigured destinations, legacy network keys, old/new client updates, invalid network arrays, signup-style inserts, and reapplication.
- The deployment transaction verified the dashboard's actual profile column selection under the `authenticated` role, owner isolation, and permission to update the new field. Its verification update was rolled back before commit.
- The Supabase REST API accepted the dashboard's full profile projection with HTTP 200 and no error after schema-cache refresh. This was a zero-row projection check; it did not expose profile records.
- Data fingerprints confirmed preservation of business-profile values (excluding the new array and the normal `updated_at` change caused by backfill), invoice data, payment data, notifications, and NEAR records.
- Preserved record counts: 7 business profiles; 58 invoices; 37 payment attempts; 25 payment settlements; 25 payment receipts; 39 NEAR invoice registrations; 23 NEAR settlement outbox entries; 23 NEAR reconciliation entries; 16 notifications.
- Access-policy definitions, ownership constraints, and auth-user trigger definitions were checked before and after the migration.
- No authenticated browser session was used to inspect the rendered dashboard. Refresh localhost to load the corrected database schema.

## Invoice-creation migration

The invoice action submitted `payment_networks` and `payment_receiving_address` columns missing from the linked project, while the old invoice currency constraint accepted only three-letter currencies. All seven business profiles also had a default currency unsupported by the feature-branch form.

- Applied and recorded `20261127100000_invoice_creation_compatibility.sql` on the linked Nodus project.
- Added the invoice destination snapshot columns and retained all three form-supported currencies; existing three-letter invoice currencies remain allowed.
- Normalized unsupported business defaults to `USDC`, preserving the supported-currency constraint.
- Backfilled immutable payment destinations onto all 25 existing open invoices and added a trigger fallback for the deployed app's older single-network writes.
- Added the multi-network public lookup used by the current invoice and checkout pages.
- Preserved fingerprints for all 58 invoice rows, 7 business profiles, and the existing invoice-feedback, payment, notification, and NEAR rows. Existing RLS policies, auth signup triggers, and prior invoice triggers were also checked before and after.
- A transaction using the actual production schema exercised the authenticated invoice-number allocator, draft creation, issuing, payment-context lookup, and legacy-app invoice insertion; its smoke-test rows and counter changes were rolled back before the migration committed.
- Post-commit checks found all required columns and functions, zero unsupported business defaults, and zero open invoices missing destination snapshots. The invoice-creation and business-profile Postgres regression tests both pass.
- Current local/remote migration status has 30 matching versions, zero remote-only versions, and 13 local-only feature migrations still pending review.

Invoice creation and issuing are verified. Live payment attempts have a separate existing USD-only check in `src/app/api/pay/[token]/attempt/route.ts`, although the invoice form offers USDC, USDT, and EURC; this migration does not change payment settlement behavior.

## Broader branch checks

`npm run test:payments` before this fix: 314 tests, 256 passed, 34 failed, 24 skipped.

`npm run test:payments` after this fix: 324 tests, 268 passed, 31 failed, 25 skipped. The new database test is skipped by default and passed when run explicitly with `PROFILE_COMPAT_DATABASE_TEST=1`.

Restoring filenames allowed previously blocked tests to execute. The notifications type assertion below was newly reachable after its missing migration file was restored; its production TypeScript input was not changed. Other remaining failures were already present in the baseline. The full branch suite is not green.

Remaining failing tests/modules:

- auth callback route sets cookies directly on redirect response and wraps exchange in try/catch
- middleware recognizes chunked Supabase auth cookies and does not reject them as unauthenticated
- Base Sepolia to Arbitrum Sepolia route request matches Circle validation inputs
- tests\\circle-status-recovery.test.mjs
- merchant feedback endpoint refuses unauthenticated access before reading invoice rows
- merchant CSS preserves every approved declaration and keyframe
- Realtime Provider: InvoiceRealtimeProvider authenticates socket and scopes to business_id
- Realtime Lifecycle: Handles token refreshes and closes initial-fetch race
- Circle checkout uses the server quote and estimates source gas for the selected network
- direct payment and missing eligible NEAR outbox remain distinguishable
- merchant balance endpoint uses the authenticated database aggregate, not wallet balances
- TypeScript database types include notifications table with restricted update schema
- source proof, Quoted route difference and collapsed audit details remain available
- payer sheet renders the five real line items in the approved five-column table
- payer customer and merchant values are escaped and missing dossier fields are not invented
- paid refresh projects the historical settlement wallet rather than the merchant's current wallet
- unavailable historical recipient evidence does not fall back to a mutable wallet
- paid refresh and live checkout receive the same merchant signature and review data
- payer Circle embedded-wallet path is removed
- merchant Circle wallet onboarding and receiving-address checks remain intact
- Receipt renders the locked scroll surface instead of the former receipt card
- Public paid invoice refresh still renders PaymentSuccessCard without checkout controls
- Verified live settlement still replaces checkout controls with the receipt
- public Circle invoice context hashes the path share token and uses an anonymous RPC client
- route discovery keeps invoice amount, status, recipient, and network authoritative on the server
- payer and merchant can select supported testnet networks without a Base-to-Arbitrum-only gate
- Task 1: src/app/actions/invoices.ts offloads NEAR registration and generates payment credentials immediately
- tests\\realtime-state.test.mjs
- Approved receipt uses the actual settled amount and transaction explorer without sample identities
- A later partial receipt never replaces the full verified settlement in the scroll
- Payee dossier prefers the immutable receipt recipient over a changed merchant wallet

`tsc --noEmit --incremental false` reports the following 10 errors in existing TypeScript files. This fix changes no TypeScript source files:

- `src/app/actions/profile.ts(16,90): error TS2345: Argument of type 'string' is not assignable to parameter of type '"sepolia" | "base-sepolia" | "arbitrum-sepolia" | "optimism-sepolia" | "arc-testnet"'.`
- `src/app/api/pay/[token]/attempt/[id]/status/route.ts(77,5): error TS2322: Type 'string | null' is not assignable to type 'string | undefined'.`
- `src/app/api/pay/[token]/attempt/[id]/status/route.ts(78,5): error TS2322: Type 'string | null' is not assignable to type 'string | undefined'.`
- `src/app/api/pay/[token]/attempt/[id]/submit/route.ts(72,11): error TS2322: Type 'string | null' is not assignable to type 'string | undefined'.`
- `src/app/api/pay/[token]/attempt/route.ts(243,7): error TS2322: Type 'null' is not assignable to type 'string'.`
- `src/app/api/pay/[token]/feedback/route.ts(29,153): error TS2322: Type 'string | null' is not assignable to type 'string | undefined'.`
- `src/app/dashboard/invoices/[id]/page.tsx(133,11): error TS2322: Type '{ id: string; source_asset_id: string; source_network: string; destination_asset_id: string; destination_network: string; transaction_hash: string | null; requested_amount: string | null; ... 6 more ...; updated_at: string; } | null' is not assignable to type '{ id: string; source_asset_id: string; source_network: string; destination_asset_id: string; destination_network: string; transaction_hash: string | null; requested_amount: string | null; ... 6 more ...; updated_at: string; } | null | undefined'.`
- `src/components/studio-dashboard.tsx(103,293): error TS2322: Type 'unknown' is not assignable to type 'ReactNode'.`
- `src/services/index.ts(1,15): error TS2307: Cannot find module './near' or its corresponding type declarations.`
- `src/types/index.ts(3,15): error TS2307: Cannot find module './near' or its corresponding type declarations.`

## Scope

The fix addresses business-profile loading. It does not certify that the branch's pending checkout, authentication, security, or CMS changes are ready to deploy. The pre-existing local edit to `src/components/notification-center.tsx` was left intact.

