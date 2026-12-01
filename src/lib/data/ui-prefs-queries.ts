// Consultas puras (reciben el cliente): se prueban contra Supabase local sin cookies de Next.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { Layout } from "@/lib/domain/layout";
import type { LayoutInput } from "@/lib/validation/layout";

type Client = SupabaseClient<Database>;

/** Layout guardado de la pantalla, o null si el usuario aún no lo ha movido. */
export async function fetchLayout(client: Client, screen: "inicio"): Promise<Layout | null> {
  const { data, error } = await client
    .from("ui_prefs")
    .select("window_order, minimized")
    .eq("screen", screen)
    .maybeSingle();
  if (error) throw new Error(`No se pudieron cargar las preferencias: ${error.message}`);
  return data ? { order: data.window_order, minimized: data.minimized } : null;
}

export async function upsertLayout(client: Client, input: LayoutInput): Promise<void> {
  // user_id lo pone auth.uid() por default; no hay trigger de updated_at.
  const { error } = await client.from("ui_prefs").upsert(
    {
      screen: input.screen,
      window_order: input.order,
      minimized: input.minimized,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,screen" },
  );
  if (error) throw new Error(`No se pudieron guardar las preferencias: ${error.message}`);
}
