import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

export type InvoiceSummary = {
  total: number;
  paid: number;
  open: number;
  overdue: number;
  cancelled: number;
  draft: number;
};

export async function getInvoiceSummary(
  supabase: SupabaseClient<Database>,
  businessId: string,
  today: string,
): Promise<InvoiceSummary | null> {
  // One RPC keeps the cookie-bound client and owner RLS in effect while
  // avoiding six separate PostgREST count requests (and their row-limit risk).
  const { data, error } = await supabase
    .rpc("get_invoice_summary", { p_business_id: businessId, p_today: today })
    .single();

  if (error || !data) return null;

  const summary: InvoiceSummary = {
    total: data.total,
    paid: data.paid,
    open: data.open,
    overdue: data.overdue,
    cancelled: data.cancelled,
    draft: data.draft,
  };
  if (Object.values(summary).some((value) => typeof value !== "number" || !Number.isFinite(value) || value < 0)) {
    return null;
  }
  return summary;
}
