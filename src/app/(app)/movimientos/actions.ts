"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { localDateOf, periodContaining, type PeriodType } from "@/lib/domain/period";
import { createServerSupabase } from "@/lib/supabase/server";
import { transactionInputSchema, type TransactionInput } from "@/lib/validation/transaction";

type FormState = ActionResult | null;

const SAVE_ERROR = "No se pudo guardar. Intenta de nuevo.";
const KIND_MISMATCH = "El rubro no corresponde al tipo de movimiento";
const NOT_FOUND = "Movimiento no encontrado";
const idSchema = z.uuid();

const FIELDS = ["kind", "amount", "occurredAt", "accountId", "categoryId", "note"] as const;

function parseForm(formData: FormData) {
  const raw: Record<string, unknown> = {};
  for (const field of FIELDS) {
    const value = formData.get(field);
    if (typeof value === "string") raw[field] = value;
  }
  return transactionInputSchema.safeParse(raw);
}

function dbError(error: { code?: string; message?: string }): ActionResult {
  // Trigger de Vales: el mensaje ya viene listo ("Vales solo para: Comida, Súper.").
  if (error.code === "23514" && error.message?.startsWith("Vales solo para:")) {
    return { ok: false, error: error.message };
  }
  // El trigger de la BD exige que el tipo del movimiento sea el del rubro (check_violation).
  return { ok: false, error: error.code === "23514" ? KIND_MISMATCH : SAVE_ERROR };
}

function refresh(): void {
  revalidatePath("/movimientos");
  revalidatePath("/");
}

/** `/movimientos?period=<inicio>` del periodo (según la preferencia del perfil) del movimiento. */
async function periodUrl(occurredAt: string): Promise<string> {
  const supabase = await createServerSupabase();
  const { data } = await supabase.from("profiles").select("default_period").single();
  const type: PeriodType = data?.default_period === "mes" ? "mes" : "quincena";
  return `/movimientos?period=${periodContaining(localDateOf(occurredAt), type).start}`;
}

function toRow(input: TransactionInput) {
  return {
    kind: input.kind,
    amount_cents: input.amountCents,
    occurred_at: input.occurredAt,
    account_id: input.accountId,
    category_id: input.categoryId,
    note: input.note,
  };
}

export async function createTransaction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = parseForm(formData);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? SAVE_ERROR };
  const supabase = await createServerSupabase();
  const { error } = await supabase
    .from("transactions")
    .insert({ ...toRow(parsed.data), source: "web" });
  if (error) return dbError(error);
  refresh();
  redirect(await periodUrl(parsed.data.occurredAt));
}

export async function updateTransaction(
  id: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: NOT_FOUND };
  const parsed = parseForm(formData);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? SAVE_ERROR };
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("transactions")
    .update(toRow(parsed.data))
    .eq("id", parsedId.data)
    .select("id");
  if (error) return dbError(error);
  if (data.length === 0) return { ok: false, error: NOT_FOUND };
  refresh();
  redirect(await periodUrl(parsed.data.occurredAt));
}

export async function deleteTransaction(id: string): Promise<FormState> {
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: NOT_FOUND };
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("transactions")
    .delete()
    .eq("id", parsedId.data)
    .select("occurred_at");
  if (error) return { ok: false, error: "No se pudo borrar. Intenta de nuevo." };
  const deleted = data[0];
  if (!deleted) return { ok: false, error: NOT_FOUND };
  refresh();
  redirect(await periodUrl(deleted.occurred_at));
}
