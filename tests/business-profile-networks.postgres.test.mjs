import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFile, mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

// Explicit opt-in: only temporary tables/functions are changed, then rolled back.
const enabled = process.env.PROFILE_COMPAT_DATABASE_TEST === "1";
const migrationPath = new URL("../supabase/migrations/20261127090000_business_profile_networks_compatibility.sql", import.meta.url);

test("profile migration preserves legacy destinations and supports both app versions", { skip: !enabled }, async () => {
  const migration = await readFile(migrationPath, "utf8").catch((error) => {
    if (error.code === "ENOENT") return "";
    throw error;
  });
  const isolatedMigration = migration
    .replaceAll("public.business_profiles", "pg_temp.business_profiles")
    .replaceAll("public.sync_business_profile_networks", "pg_temp.sync_business_profile_networks");
  const source = await readFile(new URL("../src/lib/auth/business-context.ts", import.meta.url), "utf8");
  const columns = source.match(/const columns = "([^"]+)";/)?.[1];
  assert.ok(columns, "exercise the dashboard's actual profile projection");
  const sql = `
    begin;
    create temporary table business_profiles
      (like public.business_profiles including defaults including constraints);
    alter table pg_temp.business_profiles drop column if exists receiving_networks;
    insert into pg_temp.business_profiles
      (owner_user_id, business_name, email, receiving_network, receiving_address)
    values
      ('00000000-0000-4000-8000-000000000001', 'Configured', 'configured@example.test', 'base-sepolia', '0x1111111111111111111111111111111111111111'),
      ('00000000-0000-4000-8000-000000000002', 'Unconfigured', 'unconfigured@example.test', null, null),
      ('00000000-0000-4000-8000-000000000003', 'Legacy', 'legacy@example.test', 'near:testnet', 'legacy.testnet');
    do $$ begin
      execute format('grant usage on schema %I to authenticated', pg_my_temp_schema()::regnamespace);
    end $$;
    grant select on pg_temp.business_profiles to authenticated;
    grant update (receiving_network, receiving_address) on pg_temp.business_profiles to authenticated;
    ${isolatedMigration}
    select ${columns} from pg_temp.business_profiles limit 0;
    do $$ begin
      if not exists (select 1 from pg_temp.business_profiles where business_name = 'Configured'
        and receiving_networks = array['base-sepolia'] and receiving_network = 'base-sepolia'
        and receiving_address = '0x1111111111111111111111111111111111111111') then
        raise exception 'existing destination was not preserved';
      end if;
      if not exists (select 1 from pg_temp.business_profiles where business_name = 'Unconfigured'
        and receiving_networks = '{}'::text[] and receiving_network is null and receiving_address is null) then
        raise exception 'unconfigured profile changed';
      end if;
      if not exists (select 1 from pg_temp.business_profiles where business_name = 'Legacy'
        and receiving_networks = array['near:testnet'] and receiving_address = 'legacy.testnet') then
        raise exception 'legacy destination was removed';
      end if;
    end $$;
    set local role authenticated;
    update pg_temp.business_profiles set receiving_networks = array['arbitrum-sepolia','base-sepolia']
      where business_name = 'Configured';
    reset role;
    do $$ begin
      if not exists (select 1 from pg_temp.business_profiles where business_name = 'Configured'
        and receiving_network = 'arbitrum-sepolia'
        and receiving_networks = array['arbitrum-sepolia','base-sepolia']) then
        raise exception 'new app did not synchronize the legacy field';
      end if;
    end $$;
    set local role authenticated;
    update pg_temp.business_profiles set receiving_network = 'arc-testnet' where business_name = 'Configured';
    reset role;
    do $$ begin
      if not exists (select 1 from pg_temp.business_profiles where business_name = 'Configured'
        and receiving_networks = array['arc-testnet']) then
        raise exception 'old app left stale receiving networks';
      end if;
      begin
        update pg_temp.business_profiles set receiving_networks = array['sepolia','base-sepolia','arbitrum-sepolia','optimism-sepolia','arc-testnet','sepolia']
          where business_name = 'Configured';
        raise exception 'more than five networks were accepted';
      exception when check_violation then null;
      end;
      begin
        update pg_temp.business_profiles set receiving_networks = array['arc-testnet',null]
          where business_name = 'Configured';
        raise exception 'a null network was accepted';
      exception when check_violation then null;
      end;
    end $$;
    update pg_temp.business_profiles set receiving_networks = '{}', receiving_address = null
      where business_name = 'Configured';
    do $$ begin
      if not exists (select 1 from pg_temp.business_profiles where business_name = 'Configured'
        and receiving_network is null and receiving_address is null) then
        raise exception 'clearing the new destination did not clear the legacy field';
      end if;
    end $$;
    insert into pg_temp.business_profiles (owner_user_id, business_name, email)
      values ('00000000-0000-4000-8000-000000000004', 'New signup', 'signup@example.test');
    insert into pg_temp.business_profiles
      (owner_user_id, business_name, email, receiving_network, receiving_address)
      values ('00000000-0000-4000-8000-000000000005', 'Old app insert', 'old@example.test', 'sepolia', '0x1111111111111111111111111111111111111111');
    do $$ begin
      if not exists (select 1 from pg_temp.business_profiles where business_name = 'New signup'
        and receiving_networks = '{}'::text[] and receiving_network is null) then
        raise exception 'existing signup trigger cannot create a profile';
      end if;
      if not exists (select 1 from pg_temp.business_profiles where business_name = 'Old app insert'
        and receiving_networks = array['sepolia']) then
        raise exception 'legacy insert did not initialize receiving networks';
      end if;
    end $$;
    ${isolatedMigration}
    do $$ begin
      if not exists (select 1 from pg_temp.business_profiles where business_name = 'Legacy'
        and receiving_networks = array['near:testnet']) then
        raise exception 'reapplying the migration changed existing destinations';
      end if;
    end $$;
    rollback;
  `;
  const directory = await mkdtemp(join(tmpdir(), "nodus-profile-compat-"));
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
