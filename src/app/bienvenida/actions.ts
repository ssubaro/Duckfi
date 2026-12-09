"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/lib/action-result";
import { createServerSupabase } from "@/lib/supabase/server";
import { ensureAccountInputSchema, templateInputSchema } from "@/lib/validation/welcome";
import { WELCOME_STEP_COUNT } from "@/lib/domain/welcome";

const SAVE_ERROR = "No se pudo guardar. Intenta de nuevo.";
const SESSION_ERROR = "Sesión expirada. Vuelve a entrar.";

export type EnsureAccountResult = { ok: true; accountId: string } | { ok: false; error: string };

/** Aplica la plantilla de categorías en una transacción (RPC `apply_category_template`). */
export async function applyCategoryTemplate(input: unknown): Promise<ActionResult> {
  const parsed = templateInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("apply_category_template", {
    p_expenses: parsed.data.expenses,
    p_incomes: parsed.data.incomes,
  });
  if (error) {
    return {
      ok: false,
      error:
        error.message === "invalid_template" ? "Revisa los nombres de tus categorías" : SAVE_ERROR,
    };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** save_account espera p_id null al crear (mismo patrón que `createAccount`). */
const NEW_ACCOUNT = null as unknown as string;

/**
 * Reutiliza una cuenta no archivada con el mismo nombre (sin importar mayúsculas) y tipo; si no
 * existe la crea. Así reintentar o recargar a medio paso no duplica la cuenta.
 */
export async function ensureWelcomeAccount(input: unknown): Promise<EnsureAccountResult> {
  const parsed = ensureAccountInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }
  const { name, type } = parsed.data;
  const supabase = await createServerSupabase();
  const { data: existing, error: listError } = await supabase
    .from("accounts")
    .select("id, name")
    .eq("archived", false)
    .eq("type", type);
  if (listError || !existing) return { ok: false, error: SAVE_ERROR };
  const wanted = name.toLowerCase();
  const found = existing.find((a) => a.name.trim().toLowerCase() === wanted);
  if (found) return { ok: true, accountId: found.id };

  const { data: id, error } = await supabase.rpc("save_account", {
    p_id: NEW_ACCOUNT,
    p_name: name,
    p_type: type,
    p_initial_balance_cents: 0,
    p_category_ids: [],
    p_monthly_amount_cents: null as unknown as number,
    p_renewal_day: null as unknown as number,
  });
  if (error || !id) return { ok: false, error: SAVE_ERROR };
  revalidatePath("/", "layout");
  return { ok: true, accountId: id };
}

/** Guarda el paso alcanzado. Monótono (solo sube) y solo mientras la bienvenida sigue abierta. */
export async function advanceOnboarding(step: number): Promise<ActionResult> {
  if (!Number.isInteger(step) || step < 0 || step > WELCOME_STEP_COUNT) {
    return { ok: false, error: "Paso inválido" };
  }
  const supabase = await createServerSupabase();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) return { ok: false, error: SESSION_ERROR };
  const { error } = await supabase
    .from("profiles")
    .update({ onboarding_step: step })
    .eq("user_id", userData.user.id)
    .lt("onboarding_step", step)
    .is("onboarded_at", null);
  if (error) return { ok: false, error: SAVE_ERROR };
  return { ok: true };
}

/** Marca la bienvenida como vista (una sola vez) y va a Inicio. */
export async function finishOnboarding(): Promise<ActionResult> {
  const supabase = await createServerSupabase();
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) return { ok: false, error: SESSION_ERROR };
  const { error } = await supabase
    .from("profiles")
    .update({ onboarded_at: new Date().toISOString(), onboarding_step: WELCOME_STEP_COUNT })
    .eq("user_id", userData.user.id)
    .is("onboarded_at", null);
  if (error) return { ok: false, error: SAVE_ERROR };
  revalidatePath("/", "layout");
  redirect("/");
}
