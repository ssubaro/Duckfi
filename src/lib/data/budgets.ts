import { connection } from "next/server";
import type { BudgetRow } from "@/lib/domain/budgets";
import { createServerSupabase } from "@/lib/supabase/server";
import { fetchBudgets } from "./budgets-queries";

// Igual que catalog.ts: connection() fija la lectura de la sesión al momento de la petición.
export async function listBudgets(): Promise<BudgetRow[]> {
  await connection();
  return fetchBudgets(await createServerSupabase());
}
