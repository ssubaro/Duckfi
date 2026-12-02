import type { TxRow } from "@/lib/domain/transactions";
import { fetchTransactionRows } from "./transactions-queries";
import { connection } from "next/server";
import type { Database } from "@/lib/supabase/database.types";
import { createServerSupabase } from "@/lib/supabase/server";

export type Transaction = Database["public"]["Tables"]["transactions"]["Row"];

/** Un movimiento del usuario (RLS filtra por dueño); null si no existe. */
export async function getTransaction(id: string): Promise<Transaction | null> {
  await connection();
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`No se pudo cargar el movimiento: ${error.message}`);
  return data;
}

/** Movimientos del usuario en un rango UTC [from, to), con rubro y cuenta (todas las páginas). */
export async function listTransactionRows(range: { from: string; to: string }): Promise<TxRow[]> {
  await connection();
  return fetchTransactionRows(await createServerSupabase(), range);
}
