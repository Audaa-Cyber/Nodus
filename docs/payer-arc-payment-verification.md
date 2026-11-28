# Payer Arc payment correction and verification

Date: November 27, 2026. All incident timestamps below are UTC.

## Changes

- Added a shared Circle bridge-route resolver with Arc Testnet mapping (chain ID 5042002 -> Arc_Testnet). Both quote preparation and execution validate the reviewed source and destination. Missing, same-chain, and mixed mainnet/testnet routes fail before an attempt is reserved; there is no Base Sepolia fallback.
- Moved Circle adapter/module preparation before the execution reservation. SDK setup failures therefore cannot strand a newly reserved attempt.
- Progress now depends on saved transaction references rather than the generic verifying/broadcasting stage. A reserved attempt without hashes shows no completed steps. Approval-only recovery cannot imply a source payment.
- Pending steps use numbered markers. Checkmarks appear only on completed or explicitly skipped steps. The dialog distinguishes wallet authorization, submitted payments, and recovery; it no longer describes an unsubmitted payment as settling or waiting for block confirmations.
- Kept the original Circle execution error visible alongside the recovery warning.
- Browser state is cleared when the backend returns a terminal failed attempt. A failure without a saved payment hash does not claim an observed on-chain revert.
- Repaired the existing SDK compatibility patch to detect the actual Blockchain enum namespace per entrypoint. App Kit index.cjs uses exports.Blockchain, while bridge.cjs and estimateBridge.cjs use a local Blockchain variable. The prior patch crashed the CommonJS entrypoint with ReferenceError: Blockchain is not defined. The postinstall script now repairs that entry and remains repeatable.

## Verification

- Focused tests: 17 passed, 0 failed. Covers Arc source/destination selection, supported testnet identifiers against installed Circle App Kit, invalid routes, evidence-based progress, one-shot execution protection, and ESM/CommonJS Arc SDK compatibility.
- Real isolated Chrome test on the localhost payer page: a status fixture matching the reported reserved/no-hash state displayed zero completed steps and zero checkmark icons; no block-confirmation claim appeared. Transitioning the fixture to an operator-closed failure cleared the browser attempt backup. No browser page errors were observed. The fixture was necessary because the earlier supplied payment link belongs to INV-2026-0028, whereas the reported stuck attempt belongs to INV-2026-0031. This browser test made no payment API writes.
- Installed SDK reproduction of the original Base-to-Base fallback: Circle returned error 1003, Route from Base Sepolia to Base Sepolia is not supported. The provider received only eth_accounts; no signing or send-transaction method was requested.
- Full suite (npm run test:payments): 341 tests, 284 passed, 30 failed, 27 skipped. Before these edits: 331 tests, 274 passed, the same 30 failures, 27 skipped. Failure names were compared programmatically; no new failures were introduced.
- TypeScript (npx tsc --noEmit --incremental false): the same 10 pre-existing errors, with byte-for-byte identical diagnostics before and after.
- ESLint passed on all changed source, script, and test files. Scoped git diff --check passed.
- No live wallet transaction was signed or broadcast by the agent. Successful end-to-end movement of funds still requires the payer to authorize transactions in their own wallet.

## Specific attempt recovery

- Attempt: 402bf972-6ef2-4759-b7bf-3865d2d5cbf6. Invoice: INV-2026-0031.
- Original reservation: 2026-11-27T03:40:21.808517+00:00.
- Before closure: PROCESSING, no approval hash, no payment hash, no SDK result or steps, no settlement, and no receipt. The quote had expired.
- Source-chain check: Base Sepolia blocks 64144161 through 64151014, covering 2026-11-27T03:38:21.000Z through 2026-11-27T04:01:11.000Z. No outgoing USDC Transfer or Approval events were found for the payer.
- Immediately before closure, confirmed and pending source-account nonces were both 15, unchanged from the earlier check. No pending source transactions were indicated.
- Operator closure at 2026-11-27T04:18:03.571Z: changed only this attempt status from PROCESSING to FAILED with conditional filters on its unchanged timestamp, empty references/progress, and original reservation. Re-read confirmed the result.
- The original execution reservation remains immutable and preserved. The original attempt cannot be restarted. Invoice INV-2026-0031 remains open and unpaid; a fresh attempt can be created. FAILED here records an operator-closed pre-signing route failure, not an observed on-chain revert.
- No general client-side reservation release, retry bypass, invoice settlement, or receipt fabrication was added. No other attempts were changed.

## Existing full-suite failures

- auth callback route sets cookies directly on redirect response and wraps exchange in try/catch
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

## Existing TypeScript diagnostics

```text
src/app/actions/profile.ts(16,90): error TS2345: Argument of type 'string' is not assignable to parameter of type '"sepolia" | "base-sepolia" | "arbitrum-sepolia" | "optimism-sepolia" | "arc-testnet"'.
src/app/api/pay/[token]/attempt/[id]/status/route.ts(77,5): error TS2322: Type 'string | null' is not assignable to type 'string | undefined'.
  Type 'null' is not assignable to type 'string | undefined'.
src/app/api/pay/[token]/attempt/[id]/status/route.ts(78,5): error TS2322: Type 'string | null' is not assignable to type 'string | undefined'.
  Type 'null' is not assignable to type 'string | undefined'.
src/app/api/pay/[token]/attempt/[id]/submit/route.ts(72,11): error TS2322: Type 'string | null' is not assignable to type 'string | undefined'.
  Type 'null' is not assignable to type 'string | undefined'.
src/app/api/pay/[token]/attempt/route.ts(244,7): error TS2322: Type 'null' is not assignable to type 'string'.
src/app/api/pay/[token]/feedback/route.ts(29,153): error TS2322: Type 'string | null' is not assignable to type 'string | undefined'.
  Type 'null' is not assignable to type 'string | undefined'.
src/app/dashboard/invoices/[id]/page.tsx(133,11): error TS2322: Type '{ id: string; source_asset_id: string; source_network: string; destination_asset_id: string; destination_network: string; transaction_hash: string | null; requested_amount: string | null; ... 6 more ...; updated_at: string; } | null' is not assignable to type '{ id: string; source_asset_id: string; source_network: string; destination_asset_id: string; destination_network: string; transaction_hash: string | null; requested_amount: string | null; ... 6 more ...; updated_at: string; } | null | undefined'.
  Type '{ id: string; source_asset_id: string; source_network: string; destination_asset_id: string; destination_network: string; transaction_hash: string | null; requested_amount: string | null; ... 6 more ...; updated_at: string; }' is not assignable to type '{ id: string; source_asset_id: string; source_network: string; destination_asset_id: string; destination_network: string; transaction_hash: string | null; requested_amount: string | null; ... 6 more ...; updated_at: string; }'. Two different types with this name exist, but they are unrelated.
    Types of property 'mode' are incompatible.
      Type 'string' is not assignable to type '"mock" | "live"'.
src/components/studio-dashboard.tsx(103,293): error TS2322: Type 'unknown' is not assignable to type 'ReactNode'.
src/services/index.ts(1,15): error TS2307: Cannot find module './near' or its corresponding type declarations.
src/types/index.ts(3,15): error TS2307: Cannot find module './near' or its corresponding type declarations.
```
