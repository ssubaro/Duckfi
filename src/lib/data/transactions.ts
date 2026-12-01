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
