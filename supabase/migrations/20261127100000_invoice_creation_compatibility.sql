-- Align invoice creation with the feature branch while retaining USD invoices
-- and preserving destination snapshots for existing and legacy-app invoices.

alter table public.business_profiles
  drop constraint if exists business_profiles_default_currency_format;

update public.business_profiles
set default_currency = 'USDC'
where default_currency is null
   or default_currency not in ('USDC', 'USDT', 'EURC');

alter table public.business_profiles
  alter column default_currency set default 'USDC',
  add constraint business_profiles_default_currency_supported
    check (default_currency in ('USDC', 'USDT', 'EURC'));

alter table public.invoices
  add column if not exists payment_networks text[] not null default '{}',
  add column if not exists payment_receiving_address text;

alter table public.invoices
  drop constraint if exists invoices_currency_check,
  drop constraint if exists invoices_payment_networks_supported,
  drop constraint if exists invoices_payment_receiving_address_evm;

alter table public.invoices
  add constraint invoices_currency_check
    check (currency ~ '^[A-Z]{3}$' or currency in ('USDC', 'USDT', 'EURC')),
  add constraint invoices_payment_networks_supported
    check (
      cardinality(payment_networks) <= 5
      and array_position(payment_networks, null) is null
      and payment_networks <@ array['sepolia','base-sepolia','arbitrum-sepolia','optimism-sepolia','arc-testnet']::text[]
    ),
  add constraint invoices_payment_receiving_address_evm
    check (payment_receiving_address is null or payment_receiving_address ~ '^0x[0-9a-fA-F]{40}$');

-- Existing issued invoices predate destination snapshots. Preserve their USD
-- amounts while locking in each business's current supported destination.
update public.invoices i
set payment_networks = bp.receiving_networks,
    payment_receiving_address = bp.receiving_address
from public.business_profiles bp
where bp.id = i.business_id
  and i.status in ('open', 'overdue')
  and cardinality(i.payment_networks) = 0
  and bp.receiving_address is not null
  and cardinality(bp.receiving_networks) between 1 and 5;

create or replace function public.prepare_invoice_payment_destination()
returns trigger language plpgsql set search_path = '' as $$
declare
  business_networks text[];
  business_address text;
begin
  if new.status not in ('open', 'overdue') then
    return new;
  end if;

  if cardinality(new.payment_networks) = 0 or new.payment_receiving_address is null then
    select bp.receiving_networks, bp.receiving_address
      into business_networks, business_address
      from public.business_profiles bp
      where bp.id = new.business_id;

    if cardinality(new.payment_networks) = 0 then
      new.payment_networks := coalesce(business_networks, '{}'::text[]);
    end if;
    if new.payment_receiving_address is null then
      new.payment_receiving_address := business_address;
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.prepare_invoice_payment_destination() from public, anon, authenticated;

drop trigger if exists invoices_prepare_payment_destination on public.invoices;
create trigger invoices_prepare_payment_destination
before insert or update of status on public.invoices
for each row execute function public.prepare_invoice_payment_destination();

create or replace function public.guard_invoice_payment_destination()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.status <> 'draft'
    and row(new.payment_networks, new.payment_receiving_address)
      is distinct from row(old.payment_networks, old.payment_receiving_address) then
    raise exception 'Invoice payment destination is immutable after issue';
  end if;
  return new;
end;
$$;

revoke all on function public.guard_invoice_payment_destination() from public, anon, authenticated;

drop trigger if exists invoices_payment_destination_immutable on public.invoices;
create trigger invoices_payment_destination_immutable
before update of payment_networks, payment_receiving_address on public.invoices
for each row execute function public.guard_invoice_payment_destination();

-- Let authenticated invoice actions read, create, and edit draft snapshots.
grant select (payment_networks, payment_receiving_address),
      insert (payment_networks, payment_receiving_address),
      update (payment_networks, payment_receiving_address)
  on public.invoices to authenticated;

create or replace function public.lookup_shared_payment_context(p_token_hash text)
returns table (
  invoice_id uuid,
  business_id uuid,
  invoice_number text,
  business_name text,
  amount_minor bigint,
  currency text,
  invoice_status public.invoice_status,
  receiving_address text,
  receiving_network text
)
language sql
stable
security definer
set search_path = ''
as $function$
  select
    i.id,
    i.business_id,
    i.invoice_number,
    bp.business_name,
    i.amount_minor,
    i.currency,
    case
      when i.status = 'open' and i.due_date < current_date then 'overdue'::public.invoice_status
      else i.status
    end,
    coalesce(i.payment_receiving_address, bp.receiving_address),
    coalesce(i.payment_networks[1], bp.receiving_networks[1], bp.receiving_network)
  from public.invoices i
  join public.business_profiles bp on bp.id = i.business_id
  where p_token_hash ~ '^[0-9a-f]{64}$'
    and i.share_token_hash = p_token_hash
    and i.share_token_expires_at > statement_timestamp()
  limit 1;
$function$;

revoke all on function public.lookup_shared_payment_context(text) from public;
grant execute on function public.lookup_shared_payment_context(text) to anon, authenticated;

create or replace function public.lookup_shared_payment_networks(p_token_hash text)
returns table (
  invoice_id uuid,
  receiving_address text,
  receiving_networks text[]
)
language sql
stable
security definer
set search_path = ''
as $function$
  select
    i.id,
    coalesce(i.payment_receiving_address, bp.receiving_address),
    coalesce(
      nullif(i.payment_networks, '{}'::text[]),
      nullif(bp.receiving_networks, '{}'::text[]),
      case when bp.receiving_network is null then '{}'::text[] else array[bp.receiving_network] end
    )
  from public.invoices i
  join public.business_profiles bp on bp.id = i.business_id
  where p_token_hash ~ '^[0-9a-f]{64}$'
    and i.share_token_hash = p_token_hash
    and i.share_token_expires_at > statement_timestamp()
    and i.status in ('open', 'overdue')
  limit 1;
$function$;

revoke all on function public.lookup_shared_payment_networks(text) from public;
grant execute on function public.lookup_shared_payment_networks(text) to anon, authenticated;

notify pgrst, 'reload schema';
