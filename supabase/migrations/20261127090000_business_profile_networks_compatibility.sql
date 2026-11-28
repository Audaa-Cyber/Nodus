-- Add the feature branch's profile field without the historical WorkOS migration's
-- identity conversion, RLS changes, or removal of legacy payment infrastructure.
-- Keep the singular field usable by the already-deployed application.
alter table public.business_profiles
  add column if not exists receiving_networks text[] not null default '{}';

create or replace function public.sync_business_profile_networks()
returns trigger language plpgsql set search_path = '' as $$
begin
  if coalesce(array_ndims(new.receiving_networks), 1) <> 1
    or cardinality(new.receiving_networks) > 5
    or exists (
      select 1 from unnest(new.receiving_networks) as n(network)
      where network is null or network !~ '^[a-z0-9:_-]{1,64}$'
    ) then
    raise exception 'Invalid receiving networks' using errcode = '23514';
  end if;

  if tg_op = 'INSERT' then
    if cardinality(new.receiving_networks) > 0 then
      new.receiving_network := new.receiving_networks[1];
    elsif new.receiving_network is not null then
      new.receiving_networks := array[new.receiving_network];
    end if;
  elsif new.receiving_networks is distinct from old.receiving_networks then
    new.receiving_network := new.receiving_networks[1];
  elsif new.receiving_network is distinct from old.receiving_network then
    new.receiving_networks := case when new.receiving_network is null
      then '{}'::text[] else array[new.receiving_network] end;
  end if;
  return new;
end;
$$;

revoke all on function public.sync_business_profile_networks() from public, anon, authenticated;

drop trigger if exists business_profiles_sync_networks on public.business_profiles;
create trigger business_profiles_sync_networks
before insert or update of receiving_network, receiving_networks on public.business_profiles
for each row execute function public.sync_business_profile_networks();

update public.business_profiles
set receiving_networks = array[receiving_network]
where receiving_network is not null and cardinality(receiving_networks) = 0;

grant select (receiving_networks), update (receiving_networks)
  on public.business_profiles to authenticated;

notify pgrst, 'reload schema';
