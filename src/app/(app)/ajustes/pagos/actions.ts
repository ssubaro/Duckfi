"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { createServerSupabase } from "@/lib/supabase/server";
import { MAX_PAYMENT_CENTS, scheduledPaymentSchema } from "@/lib/validation/scheduled-payment";

const SAVE_ERROR = "No se pudo guardar. Intenta de nuevo.";
const NOT_FOUND = "No encontramos ese pago";
const idSchema = z.uuid();

/** Códigos estables de las RPC (campo `message`) → texto para la persona. */
const RPC_ERRORS: Record<string, string> = {
  start_in_past: "La fecha de inicio no puede ser pasada",
  occurrence_not_found: NOT_FOUND,
  payment_not_found: NOT_FOUND,
  occurrence_not_pending: "Ese pago ya se marcó como no pagado este mes",
  payment_has_paid: "Ya tiene cobros anotados: cancélalo en lugar de borrarlo",
  invalid_amount: "El monto debe ser mayor a 0",
  not_authenticated: "Sesión expirada. Vuelve a entrar.",
};

function rpcError(error: { message?: string; code?: string }): ActionResult {
  const message = error.message ?? "";
  const known = RPC_ERRORS[message];
  if (known) return { ok: false, error: known };
  // check_violation del trigger de Vales: el mensaje ya viene en español ("Vales solo para: …").
  if (error.code === "23514" && message.startsWith("Vales solo para:")) {
    return { ok: false, error: message };
  }
  return { ok: false, error: SAVE_ERROR };
}

function refresh(): void {
  revalidatePath("/");
  revalidatePath("/ajustes/pagos");
  revalidatePath("/movimientos");
}

/** Alta (`id` null) o edición de un pago programado. Al editar, la fecha de inicio no se usa. */
export async function savePayment(id: string | null, input: unknown): Promise<ActionResult> {
  let paymentId: string | null = null;
  if (id !== null) {
    const parsedId = idSchema.safeParse(id);
    if (!parsedId.success) return { ok: false, error: NOT_FOUND };
    paymentId = parsedId.data;
  }
  const raw =
    paymentId !== null && typeof input === "object" && input !== null
      ? { ...input, startsOn: undefined }
      : input;
  const parsed = scheduledPaymentSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Datos inválidos" };
  }
  const v = parsed.data;
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("save_scheduled_payment", {
    p_id: paymentId,
    p_name: v.name,
    p_kind: v.kind,
    p_type: v.type,
    p_amount_cents: v.amountCents,
    p_days: v.days,
    p_account_id: v.accountId,
    p_category_id: v.categoryId,
    p_mode: v.mode,
    p_starts_on: v.startsOn,
    p_installments_total: v.installments?.months ?? null,
    p_installments_paid_before: v.installments?.alreadyPaid ?? null,
    p_total_cents: v.installments?.totalCents ?? null,
  });
  if (error) return rpcError(error);
  refresh();
  return { ok: true };
}

/** "Ya lo pagué": anota el movimiento. `already_paid` (doble toque) cuenta como éxito. */
export async function payOccurrence(
  occurrenceId: string,
  amountCents?: number,
): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(occurrenceId);
  if (!parsedId.success) return { ok: false, error: NOT_FOUND };
  if (
    amountCents !== undefined &&
    (!Number.isInteger(amountCents) || amountCents < 1 || amountCents > MAX_PAYMENT_CENTS)
  ) {
    return { ok: false, error: RPC_ERRORS.invalid_amount! };
  }
  const supabase = await createServerSupabase();
  const { error } = await supabase.rpc("pay_scheduled_occurrence", {
    p_occurrence_id: parsedId.data,
    // La RPC usa el monto de la ocurrencia cuando recibe null (la firma generada no lo tipa).
    p_amount_cents: (amountCents ?? null) as unknown as number,
  });
  if (error) return rpcError(error);
  refresh();
  return { ok: true };
}

async function simpleAction(
  id: string,
  rpc:
    | "skip_scheduled_occurrence"
    | "pause_scheduled_payment"
    | "resume_scheduled_payment"
    | "cancel_scheduled_payment"
    | "delete_scheduled_payment",
): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: NOT_FOUND };
  const supabase = await createServerSupabase();
  const { error } =
    rpc === "skip_scheduled_occurrence"
      ? await supabase.rpc(rpc, { p_occurrence_id: parsedId.data })
      : await supabase.rpc(rpc, { p_id: parsedId.data });
  if (error) return rpcError(error);
  refresh();
  return { ok: true };
}

export async function skipOccurrence(occurrenceId: string): Promise<ActionResult> {
  return simpleAction(occurrenceId, "skip_scheduled_occurrence");
}

export async function pausePayment(id: string): Promise<ActionResult> {
  return simpleAction(id, "pause_scheduled_payment");
}

export async function resumePayment(id: string): Promise<ActionResult> {
  return simpleAction(id, "resume_scheduled_payment");
}

export async function cancelPayment(id: string): Promise<ActionResult> {
  return simpleAction(id, "cancel_scheduled_payment");
}

export async function deletePayment(id: string): Promise<ActionResult> {
  return simpleAction(id, "delete_scheduled_payment");
}
