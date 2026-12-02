"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { isPrivate } from "@/lib/data/prefs";
import {
  PRIVACY_COOKIE,
  PRIVACY_COOKIE_OPTIONS,
  THEME_COOKIE,
  THEME_COOKIE_OPTIONS,
  THEMES,
  type Theme,
} from "@/lib/prefs";
import { createServerSupabase } from "@/lib/supabase/server";

/** El ojo: invierte el modo privado de esta sesión (cookie de sesión, nunca el perfil). */
export async function togglePrivacy(): Promise<void> {
  const hidden = await isPrivate();
  (await cookies()).set(PRIVACY_COOKIE, hidden ? "0" : "1", PRIVACY_COOKIE_OPTIONS);
  revalidatePath("/", "layout");
}

const themeSchema = z.enum(THEMES);

/** Guarda el tema en el perfil y en la cookie que lee el script del <head>. */
export async function setTheme(theme: Theme): Promise<ActionResult> {
  const parsed = themeSchema.safeParse(theme);
  if (!parsed.success) return { ok: false, error: "Tema inválido" };
  const supabase = await createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, error: "Inicia sesión de nuevo." };
  const { error } = await supabase
    .from("profiles")
    .update({ theme: parsed.data })
    .eq("user_id", auth.user.id);
  if (error) return { ok: false, error: "No se pudo guardar. Intenta de nuevo." };
  (await cookies()).set(THEME_COOKIE, parsed.data, THEME_COOKIE_OPTIONS);
  revalidatePath("/", "layout");
  return { ok: true };
}
