"use server";

import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/lib/action-result";
import { upsertLayout } from "@/lib/data/ui-prefs-queries";
import { createServerSupabase } from "@/lib/supabase/server";
import { layoutInputSchema } from "@/lib/validation/layout";

export async function saveLayout(input: unknown): Promise<ActionResult> {
  const parsed = layoutInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }
  try {
    await upsertLayout(await createServerSupabase(), parsed.data);
  } catch {
    return { ok: false, error: "No se pudo guardar. Intenta de nuevo." };
  }
  revalidatePath("/");
  return { ok: true };
}
