import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile, mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";

const enabled = process.env.USDC_PAYMENT_DATABASE_TEST === "1";
const applyMigration = process.env.USDC_PAYMENT_DATABASE_TEST_MODE !== "live";
const migrationPath = new URL("../supabase/migrations/20261127110000_usdc_live_payment_compatibility.sql", import.meta.url);

test("USDC CCTP invoice payments pass the committed execution reservation", { skip: !enabled }, async () => {
  const migration = await readFile(migrationPath, "utf8");
  const invoiceId = randomUUID();
  const attemptId = randomUUID();
  const idempotencyKey = randomUUID();
const legacyInvoiceId = randomUUID();
const legacyAttemptId = randomUUID();
const legacyIdempotencyKey = randomUUID();
  const tokenHash = randomUUID().replaceAll("-", "").padEnd(64, "a").slice(0, 64);
const legacyTokenHash = randomUUID().replaceAll("-", "").padEnd(64, "b").slice(0, 64);
  const payer = "0x1111111111111111111111111111111111111111";
  const depositAddress = "0x2222222222222222222222222222222222222222";
  const migrationApplied = migration.replace("notify pgrst, 'reload schema';", "");
  const sql = `
    begin;
    set local statement_timeout = '30s';
    ${applyMigration ? migrationApplied : ""}
    do $$ declare owner_id uuid; begin
      select owner_user_id into owner_id from public.business_profiles
        where cardinality(receiving_networks)>0 and receiving_address is not null limit 1;
      if owner_id is null then raise exception 'No configured business profile is available for the smoke test'; end if;
      insert into public.invoices
        (id,business_id,invoice_number,description,amount_minor,currency,issue_date,status,
         share_token_hash,share_token_expires_at,payment_networks,payment_receiving_address)
      select '${invoiceId}'::uuid,id,'USDC-CURRENCY-TEST-${invoiceId.slice(0,8)}','CCTP currency test',1250,
        'USDC',current_date,'open','${tokenHash}','2099-01-01T00:00:00Z'::timestamptz,
        array['base-sepolia']::text[],receiving_address
      from public.business_profiles where owner_user_id=owner_id;
      if not found then raise exception 'Could not create the transactional smoke-test invoice'; end if;
      insert into public.payment_attempts
        (id,invoice_id,business_id,mode,source_asset_id,source_network,destination_asset_id,destination_network,
         recipient_address,idempotency_key,requested_amount,expected_received_amount,deposit_address,
         quote_expires_at,quote_snapshot,status)
      select '${attemptId}'::uuid,'${invoiceId}'::uuid,bp.id,'live','sepolia:usdc','sepolia',
        'base-sepolia:usdc','base-sepolia',i.payment_receiving_address,'${idempotencyKey}'::uuid,
        '12600000','12500000','${depositAddress}',statement_timestamp()+interval '4 minutes',
        jsonb_build_object('type','circle_cctp','invoiceId','${invoiceId}',
          'invoiceAmountMinor','1250','invoiceCurrency','USDC','payer','${payer}',
          'sourceNetwork','sepolia','sourceAssetId','sepolia:usdc',
          'destinationNetwork','base-sepolia','destinationAssetId','base-sepolia:usdc',
          'recipient',lower(i.payment_receiving_address),'minimumReceived','12500000',
          'amountReceived','12.5','totalDebit','12.6','feeTotal','0.1',
          'quoteExpiresAt',(statement_timestamp()+interval '4 minutes')::text,'quote','0x01'),
        'PENDING_DEPOSIT'
      from public.invoices i join public.business_profiles bp on bp.id=i.business_id where i.id='${invoiceId}';
      if not found then raise exception 'Could not create the transactional smoke-test attempt'; end if;
      insert into public.invoices
        (id,business_id,invoice_number,description,amount_minor,currency,issue_date,status,
         share_token_hash,share_token_expires_at,payment_networks,payment_receiving_address)
      select '${legacyInvoiceId}'::uuid,id,'USD-CURRENCY-TEST-${legacyInvoiceId.slice(0,8)}','Legacy USD CCTP test',1250,
        'USD',current_date,'open','${legacyTokenHash}','2099-01-01T00:00:00Z'::timestamptz,
        array['base-sepolia']::text[],receiving_address
      from public.business_profiles where owner_user_id=owner_id;
      insert into public.payment_attempts
        (id,invoice_id,business_id,mode,source_asset_id,source_network,destination_asset_id,destination_network,
         recipient_address,idempotency_key,requested_amount,expected_received_amount,deposit_address,
         quote_expires_at,quote_snapshot,status)
      select '${legacyAttemptId}'::uuid,'${legacyInvoiceId}'::uuid,bp.id,'live','sepolia:usdc','sepolia',
        'base-sepolia:usdc','base-sepolia',i.payment_receiving_address,'${legacyIdempotencyKey}'::uuid,
        '12600000','12500000','${depositAddress}',statement_timestamp()+interval '4 minutes',
        jsonb_build_object('type','circle_cctp','invoiceId','${legacyInvoiceId}',
          'invoiceAmountMinor','1250','invoiceCurrency','USD','payer','${payer}',
          'sourceNetwork','sepolia','sourceAssetId','sepolia:usdc',
          'destinationNetwork','base-sepolia','destinationAssetId','base-sepolia:usdc',
          'recipient',lower(i.payment_receiving_address),'minimumReceived','12500000',
          'amountReceived','12.5','totalDebit','12.6','feeTotal','0.1',
          'quoteExpiresAt',(statement_timestamp()+interval '4 minutes')::text,'quote','0x01'),
        'PENDING_DEPOSIT'
      from public.invoices i join public.business_profiles bp on bp.id=i.business_id where i.id='${legacyInvoiceId}';
    end $$;
    do $$ declare reserved public.payment_attempts; begin
      select * into reserved from public.mark_circle_execution_started('${tokenHash}','${attemptId}'::uuid,'${payer}');
      if reserved.id is distinct from '${attemptId}'::uuid
        or reserved.status is distinct from 'PROCESSING'
        or reserved.circle_execution_reserved_at is null then
        raise exception 'USDC invoice execution was not reserved';
      end if;
      select * into reserved from public.mark_circle_execution_started('${legacyTokenHash}','${legacyAttemptId}'::uuid,'${payer}');
      if reserved.id is distinct from '${legacyAttemptId}'::uuid
        or reserved.status is distinct from 'PROCESSING'
        or reserved.circle_execution_reserved_at is null then
        raise exception 'legacy USD invoice execution was not preserved';
      end if;
    end $$;
    rollback;
  `;
  const directory = await mkdtemp(join(tmpdir(), "nodus-usdc-payment-"));
  try {
    const file = join(directory, "reservation.sql");
    await writeFile(file, sql);
    const result = spawnSync(process.execPath, [
      fileURLToPath(new URL("../node_modules/supabase/dist/supabase.js", import.meta.url)),
      "db", "query", "--remote", "--file", file, "--yes",
    ], { encoding: "utf8", windowsHide: true, timeout: 120000,
      env: { ...process.env, SUPABASE_TELEMETRY_DISABLED: "1" } });
    assert.equal(result.status, 0, `${result.stdout}\n${result.stderr}\n${result.error ?? ""}`);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
