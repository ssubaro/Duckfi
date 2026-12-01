"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createServerSupabase } from "@/lib/supabase/server";
import { accountInputSchema, categoryInputSchema } from "@/lib/validation/catalog";

export type ActionResult = { ok: true } | { ok: false; error: string };

const SAVE_ERROR = "No se pudo guardar. Intenta de nuevo.";
const idSchema = z.uuid();
// El tipo (gasto/ingreso) de un rubro no cambia después de crearlo: los movimientos ya lo usan.
const categoryUpdateSchema = categoryInputSchema.omit({ kind: true });

function invalid(error: z.ZodError): ActionResult {
  return { ok: false, error: error.issues[0]?.message ?? "Datos inválidos" };
}

function refresh(): void {
  revalidatePath("/ajustes", "layout");
  revalidatePath("/nuevo");
}

export async function createCategory(input: unknown): Promise<ActionResult> {
  const parsed = categoryInputSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("categories").insert({
    name: parsed.data.name,
    kind: parsed.data.kind,
    color_index: parsed.data.colorIndex,
  });
  if (error) return { ok: false, error: SAVE_ERROR };
  refresh();
  return { ok: true };
}

export async function updateCategory(id: string, input: unknown): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: "Rubro no encontrado" };
  const parsed = categoryUpdateSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("categories")
    .update({ name: parsed.data.name, color_index: parsed.data.colorIndex })
    .eq("id", parsedId.data)
    .select("id");
  if (error) return { ok: false, error: SAVE_ERROR };
  if (data.length === 0) return { ok: false, error: "Rubro no encontrado" };
  refresh();
  return { ok: true };
}

export async function setCategoryArchived(id: string, archived: boolean): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success || typeof archived !== "boolean") {
    return { ok: false, error: "Rubro no encontrado" };
  }
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("categories")
    .update({ archived })
    .eq("id", parsedId.data)
    .select("id");
  if (error) return { ok: false, error: SAVE_ERROR };
  if (data.length === 0) return { ok: false, error: "Rubro no encontrado" };
  refresh();
  return { ok: true };
}

export async function createAccount(input: unknown): Promise<ActionResult> {
  const parsed = accountInputSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("accounts").insert({
    name: parsed.data.name,
    type: parsed.data.type,
    initial_balance_cents: parsed.data.initialBalanceCents,
  });
  if (error) return { ok: false, error: SAVE_ERROR };
  refresh();
  return { ok: true };
}

export async function updateAccount(id: string, input: unknown): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: "Cuenta no encontrada" };
  const parsed = accountInputSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("accounts")
    .update({
      name: parsed.data.name,
      type: parsed.data.type,
      initial_balance_cents: parsed.data.initialBalanceCents,
    })
    .eq("id", parsedId.data)
    .select("id");
  if (error) return { ok: false, error: SAVE_ERROR };
  if (data.length === 0) return { ok: false, error: "Cuenta no encontrada" };
  refresh();
  return { ok: true };
}

/** Archivar la cuenta predeterminada la quita como predeterminada del Atajo. */
export async function setAccountArchived(id: string, archived: boolean): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success || typeof archived !== "boolean") {
    return { ok: false, error: "Cuenta no encontrada" };
  }
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("accounts")
    .update({ archived })
    .eq("id", parsedId.data)
    .select("id");
  if (error) return { ok: false, error: SAVE_ERROR };
  if (data.length === 0) return { ok: false, error: "Cuenta no encontrada" };
  if (archived) {
    const { error: clearError } = await supabase
      .from("profiles")
      .update({ default_account_id: null })
      .eq("default_account_id", parsedId.data);
    if (clearError) return { ok: false, error: SAVE_ERROR };
  }
  refresh();
  return { ok: true };
}

export async function setDefaultAccount(id: string): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: "Cuenta no encontrada" };
  const supabase = await createServerSupabase();
  const { data: account, error: accountError } = await supabase
    .from("accounts")
    .select("id")
    .eq("id", parsedId.data)
    .eq("archived", false)
    .maybeSingle();
  if (accountError) return { ok: false, error: SAVE_ERROR };
  if (!account) return { ok: false, error: "Esa cuenta no está disponible" };
  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData.user) return { ok: false, error: "Sesión expirada. Vuelve a entrar." };
  const { error } = await supabase
    .from("profiles")
    .update({ default_account_id: account.id })
    .eq("user_id", userData.user.id);
  if (error) return { ok: false, error: SAVE_ERROR };
  refresh();
  return { ok: true };
}
