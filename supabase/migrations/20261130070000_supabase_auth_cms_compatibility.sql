-- Preserve the current Supabase Auth profile privileges after older grant hardening.
grant insert on public.business_profiles to authenticated;
grant update (receiving_networks) on public.business_profiles to authenticated;

-- The identity-column rename did not update these PL/pgSQL function bodies.
do $migration$
declare
  signature text;
  definition text;
begin
  foreach signature in array array[
    'public.nodus_cms_save_document(uuid,text,text,text,text,jsonb,jsonb,text,text)',
    'public.nodus_studio_audit_document_change()'
  ] loop
    definition := replace(pg_get_functiondef(signature::regprocedure),
      'a.workos_user_id', 'a.supabase_user_id');
    if position('workos_user_id' in definition) > 0 then
      raise exception 'Unresolved legacy CMS identity reference in %', signature;
    end if;
    execute definition;
  end loop;
end;
$migration$;
