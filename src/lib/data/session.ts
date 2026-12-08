import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import { createServerSupabase } from "@/lib/supabase/server";

/** Correo de la sesión actual (null si no se pudo leer). */
export const getUserEmail = cache(async (): Promise<string | null> => {
  await connection();
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.auth.getUser();
  return error ? null : (data.user?.email ?? null);
});
