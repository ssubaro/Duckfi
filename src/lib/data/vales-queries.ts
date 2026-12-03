// Consultas puras (reciben el cliente): se prueban contra Supabase local sin cookies de Next.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

type Client = SupabaseClient<Database>;

/** Rubros ligados a cuentas Vales no archivadas ("rubros de vales"). */
export async function fetchVoucherCategoryIds(client: Client): Promise<Set<string>> {
  const { data, error } = await client
    .from("account_categories")
    .select("category_id, accounts!inner(type, archived)")
    .eq("accounts.type", "voucher")
    .eq("accounts.archived", false);
  if (error) throw new Error(`No se pudieron cargar los rubros de vales: ${error.message}`);
  return new Set(data.map((r) => r.category_id));
}

/**
 * Saldo de las cuentas Vales activas; null si no hay ninguna (la ventana de saldo no se muestra).
 */
export async function fetchVoucherBalance(client: Client): Promise<number | null> {
  const { count, error: countError } = await client
    .from("accounts")
    .select("id", { count: "exact", head: true })
    .eq("type", "voucher")
    .eq("archived", false);
  if (countError) throw new Error(`No se pudo cargar el saldo de vales: ${countError.message}`);
  if (!count) return null;
  const { data, error } = await client.rpc("voucher_balance_cents");
  if (error) throw new Error(`No se pudo cargar el saldo de vales: ${error.message}`);
  return Number(data);
}
