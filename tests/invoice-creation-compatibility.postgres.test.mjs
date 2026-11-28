import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile, mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const enabled = process.env.INVOICE_COMPAT_DATABASE_TEST === "1";
const migrationPath = new URL("../supabase/migrations/20261127100000_invoice_creation_compatibility.sql", import.meta.url);
const shareHash = "a64a29c394b0376f01c8a2341968ef5c9f687c84d2cb537291f1e85a7360594a";
const destination = "0x1111111111111111111111111111111111111111";

test("invoice migration permits supported stablecoins and snapshots destinations without rewriting legacy invoices", { skip: !enabled }, async () => {
  const migration = await readFile(migrationPath, "utf8").catch((error) => {
    if (error.code === "ENOENT") return "";
    throw error;
  });
  const isolatedMigration = migration
    .replaceAll("public.business_profiles", "pg_temp.business_profiles")
    .replaceAll("public.invoices", "pg_temp.invoices")
    .replaceAll("public.sync_business_profile_networks", "pg_temp.sync_business_profile_networks")
    .replaceAll("public.prepare_invoice_payment_destination", "pg_temp.prepare_invoice_payment_destination")
    .replaceAll("public.guard_invoice_payment_destination", "pg_temp.guard_invoice_payment_destination")
    .replaceAll("public.lookup_shared_payment_context", "pg_temp.lookup_shared_payment_context")
    .replaceAll("public.lookup_shared_payment_networks", "pg_temp.lookup_shared_payment_networks");

  const sql = `
    begin;
    create temporary table business_profiles (like public.business_profiles including all);
    create temporary table invoices (like public.invoices including all);
    alter table pg_temp.business_profiles
      drop constraint if exists business_profiles_default_currency_supported,
      alter column default_currency set default 'USD';
    alter table pg_temp.business_profiles
      add constraint business_profiles_default_currency_format check (default_currency ~ '^[A-Z]{3}$');
    alter table pg_temp.invoices
      drop constraint if exists invoices_currency_check,
      drop constraint if exists invoices_payment_networks_supported,
      drop constraint if exists invoices_payment_receiving_address_evm,
      drop column if exists payment_networks,
      drop column if exists payment_receiving_address;
    alter table pg_temp.invoices
      add constraint invoices_currency_check check (currency ~ '^[A-Z]{3}$');
    insert into pg_temp.business_profiles
      (id,owner_user_id,business_name,email,default_currency,receiving_network,receiving_networks,receiving_address)
    values ('00000000-0000-4000-8000-000000000101','00000000-0000-4000-8000-000000000102',
      'Invoice migration fixture','fixture@example.test','USD','base-sepolia',array['base-sepolia'],
      '${destination}');
    insert into pg_temp.invoices
      (id,business_id,invoice_number,customer_name,description,amount_minor,currency,issue_date,status,
       share_token_hash,share_token_expires_at,line_items,subtotal_minor,tax_rate_bps,discount_minor)
    values ('00000000-0000-4000-8000-000000000103','00000000-0000-4000-8000-000000000101',
      'FIXTURE-LEGACY','Legacy invoice','Preserved existing invoice',2500,'USD',current_date,'open',
      '${shareHash}','2099-01-01T00:00:00Z', '[{"description":"Preserved item","quantity":1,"unitPriceMinor":2500,"lineTotalMinor":2500}]'::jsonb,2500,0,0);
    ${isolatedMigration}
    do $$ declare row_count integer; actual_amount bigint; actual_currency text; actual_networks text[]; actual_address text; begin
      select count(*) into row_count from pg_temp.invoices where invoice_number = 'FIXTURE-LEGACY';
      if row_count <> 1 then raise exception 'legacy invoice was removed'; end if;
      select amount_minor,currency,payment_networks,payment_receiving_address
        into actual_amount,actual_currency,actual_networks,actual_address
        from pg_temp.invoices where invoice_number = 'FIXTURE-LEGACY';
      if actual_amount <> 2500 or actual_currency <> 'USD'
        or actual_networks <> array['base-sepolia'] or actual_address <> '${destination}' then
        raise exception 'legacy invoice details or payment destination were not preserved';
      end if;
      if (select default_currency from pg_temp.business_profiles where business_name='Invoice migration fixture') <> 'USDC' then
        raise exception 'business default currency was not migrated to a supported value';
      end if;
      if (select count(*) from pg_temp.lookup_shared_payment_context('${shareHash}') p
        where p.invoice_id = '00000000-0000-4000-8000-000000000103'::uuid
          and p.receiving_network = 'base-sepolia' and p.receiving_address = '${destination}') <> 1 then
        raise exception 'public payment context did not use the saved invoice destination';
      end if;
      if (select count(*) from pg_temp.lookup_shared_payment_networks('${shareHash}') p
        where p.invoice_id = '00000000-0000-4000-8000-000000000103'::uuid
          and p.receiving_networks = array['base-sepolia'] and p.receiving_address = '${destination}') <> 1 then
        raise exception 'public payment options did not use the saved invoice destination';
      end if;
      if not has_function_privilege('anon', 'pg_temp.lookup_shared_payment_networks(text)', 'EXECUTE')
        or not has_function_privilege('authenticated', 'pg_temp.lookup_shared_payment_context(text)', 'EXECUTE') then
        raise exception 'public checkout cannot read invoice payment options';
      end if;
      if not has_column_privilege('authenticated', 'pg_temp.invoices', 'payment_networks', 'INSERT')
        or not has_column_privilege('authenticated', 'pg_temp.invoices', 'payment_networks', 'SELECT')
        or not has_column_privilege('authenticated', 'pg_temp.invoices', 'payment_networks', 'UPDATE') then
        raise exception 'authenticated invoice actions cannot read and save payment options';
      end if;
    end $$;
    insert into pg_temp.invoices
      (id,business_id,invoice_number,customer_name,description,amount_minor,currency,issue_date,status,
       share_token_hash,share_token_expires_at,line_items,subtotal_minor,tax_rate_bps,discount_minor,
       payment_networks,payment_receiving_address)
    values ('00000000-0000-4000-8000-000000000104','00000000-0000-4000-8000-000000000101',
      'FIXTURE-STABLECOIN','Supported currency','Draft invoice',1250,'USDC',current_date,'draft',
      repeat('b',64),'2099-01-01T00:00:00Z', '[{"description":"Item","quantity":1,"unitPriceMinor":1250,"lineTotalMinor":1250}]'::jsonb,1250,0,0,
      array['base-sepolia'],'${destination}');
    insert into pg_temp.invoices
      (id,business_id,invoice_number,customer_name,description,amount_minor,currency,issue_date,status,
       share_token_hash,share_token_expires_at,line_items,subtotal_minor,tax_rate_bps,discount_minor)
    values ('00000000-0000-4000-8000-000000000105','00000000-0000-4000-8000-000000000101',
      'FIXTURE-LEGACY-APP','Old app invoice','Old app open invoice',500,'USD',current_date,'open',
      repeat('c',64),'2099-01-01T00:00:00Z','[]'::jsonb,500,0,0);
    do $$ declare destination_guarded boolean := false; begin
      if not exists (select 1 from pg_temp.invoices where invoice_number = 'FIXTURE-LEGACY-APP'
        and payment_networks = array['base-sepolia'] and payment_receiving_address = '${destination}') then
        raise exception 'legacy app issue did not snapshot business destination';
      end if;
      begin
        update pg_temp.invoices set payment_receiving_address = '0x2222222222222222222222222222222222222222'
          where invoice_number = 'FIXTURE-LEGACY-APP';
      exception when raise_exception then
        if sqlerrm <> 'Invoice payment destination is immutable after issue' then raise; end if;
        destination_guarded := true;
      end;
      if not destination_guarded then raise exception 'issued payment destination was mutable'; end if;
      begin
        insert into pg_temp.invoices
          (business_id,invoice_number,description,amount_minor,currency,issue_date,status,line_items,subtotal_minor,tax_rate_bps,discount_minor)
        values ('00000000-0000-4000-8000-000000000101','FIXTURE-INVALID-CURRENCY','Invalid currency',500,'USDX',current_date,'draft','[]'::jsonb,500,0,0);
        raise exception 'unsupported currency was accepted';
      exception when check_violation then null;
      end;
      begin
        update pg_temp.invoices set payment_networks = array['base-sepolia', null]
          where invoice_number = 'FIXTURE-STABLECOIN';
        raise exception 'payment network array containing NULL was accepted';
      exception when check_violation then null;
      end;
    end $$;
    rollback;
  `;
  const directory = await mkdtemp(join(tmpdir(), "nodus-invoice-compat-"));
  try {
    const file = join(directory, "regression.sql");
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
