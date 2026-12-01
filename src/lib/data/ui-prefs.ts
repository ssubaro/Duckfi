import { connection } from "next/server";
import { INICIO_WINDOWS, normalizeLayout, type Layout } from "@/lib/domain/layout";
import { createServerSupabase } from "@/lib/supabase/server";
import { fetchLayout } from "./ui-prefs-queries";

/** Layout ya normalizado (ids desconocidos fuera, ventanas nuevas al final). */
export async function getLayout(screen: "inicio"): Promise<Layout> {
  await connection();
  try {
    const saved = await fetchLayout(await createServerSupabase(), screen);
    return normalizeLayout(saved, INICIO_WINDOWS);
  } catch (error) {
    console.error("No se pudo leer el layout; se usa el de fábrica", error);
    return normalizeLayout(null, INICIO_WINDOWS);
  }
}
