-- Phase 4: cover frequently filtered/sorted dashboard queries.
create index if not exists invoices_business_status_due_date_idx
  on public.invoices (business_id, status, due_date);

create index if not exists payment_settlements_business_outcome_provider_created_idx
  on public.payment_settlements (business_id, outcome, provider_status, created_at desc);
