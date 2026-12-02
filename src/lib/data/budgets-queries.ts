// Consultas puras (reciben el cliente): se prueban contra Supabase local sin cookies de Next.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { BudgetRow } from "@/lib/domain/budgets";
import type { Database } from "@/lib/supabase/database.types";

type Client = SupabaseClient<Database>;

export async function fetchBudgets(client: Client): Promise<BudgetRow[]> {
  const { data, error } = await client
    .from("budgets")
    .select("category_id, period_type, limit_cents")
    .order("created_at")
    .order("id");
  if (error) throw new Error(`No se pudieron cargar los presupuestos: ${error.message}`);
  return data.map((b) => ({
    categoryId: b.category_id,
    periodType: b.period_type === "mes" ? "mes" : "quincena",
    limitCents: b.limit_cents,
  }));
}

/** Solo los rubros de gasto no archivados se presupuestan (RLS acota al dueño). */
export async function isBudgetableCategory(client: Client, categoryId: string): Promise<boolean> {
  const { data, error } = await client
    .from("categories")
    .select("id")
    .eq("id", categoryId)
    .eq("kind", "expense")
    .eq("archived", false)
    .maybeSingle();
  if (error) throw new Error(`No se pudo verificar el rubro: ${error.message}`);
  return data !== null;
}
