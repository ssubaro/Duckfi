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
 * Task 2 lo reemplaza: el saldo acumulado de vales ya no existe (ahora es monto mensual).
 * Devuelve null para que la ventana de saldo no se muestre mientras tanto.
 */
export async function fetchVoucherBalance(_client: Client): Promise<number | null> {
  void _client;
  return null;
}
