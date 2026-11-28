-- Return every overview invoice count from one Postgres SELECT.
-- SECURITY INVOKER keeps the existing owner row-level-security policy active:
-- callers can only summarize invoices in a business profile they own.
create or replace function public.get_invoice_summary(
  p_business_id uuid,
  p_today date
)
returns table (
  total bigint,
  paid bigint,
  open bigint,
  overdue bigint,
  cancelled bigint,
  draft bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    count(*) filter (where business_id = p_business_id) as total,
    count(*) filter (where business_id = p_business_id and status = 'paid') as paid,
    count(*) filter (where business_id = p_business_id and status = 'open' and (due_date is null or due_date >= p_today)) as open,
    count(*) filter (where business_id = p_business_id and (status = 'overdue' or (status = 'open' and due_date < p_today))) as overdue,
    count(*) filter (where business_id = p_business_id and status = 'cancelled') as cancelled,
    count(*) filter (where business_id = p_business_id and status = 'draft') as draft
  from public.invoices
  where business_id = p_business_id;
$$;

revoke all on function public.get_invoice_summary(uuid, date) from public, anon;
grant execute on function public.get_invoice_summary(uuid, date) to authenticated;
