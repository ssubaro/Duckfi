import { connection } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

export interface TokenStatus {
  createdAt: string;
  lastUsedAt: string | null;
}

/** Estado del token activo del Atajo (sin el token: en BD solo existe su hash). */
export async function getActiveTokenStatus(): Promise<TokenStatus | null> {
  await connection();
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("api_tokens")
    .select("created_at, last_used_at")
    .is("revoked_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`No se pudo cargar el token del Atajo: ${error.message}`);
  return data ? { createdAt: data.created_at, lastUsedAt: data.last_used_at } : null;
}
