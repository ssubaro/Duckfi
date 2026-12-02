"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { isBudgetableCategory } from "@/lib/data/budgets-queries";
import { todayLocal } from "@/lib/domain/period";
import { createServerSupabase } from "@/lib/supabase/server";
import { budgetInputSchema } from "@/lib/validation/budget";
import { contributionInputSchema, goalInputSchema, TARGET_ERROR } from "@/lib/validation/goal";

const SAVE_ERROR = "No se guardó. Intenta de nuevo.";
const GOAL_NOT_FOUND = "Meta no encontrada";
const idSchema = z.uuid();

function invalid(error: z.ZodError): ActionResult {
  return { ok: false, error: error.issues[0]?.message ?? "Datos inválidos" };
}

function refresh(): void {
  revalidatePath("/metas", "layout");
  revalidatePath("/");
}

/** Vacío quita el límite; si no, lo fija para el rubro y tipo de periodo. */
export async function setBudget(input: unknown): Promise<ActionResult> {
  const parsed = budgetInputSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { categoryId, periodType, cents } = parsed.data;
  const supabase = await createServerSupabase();
  if (cents === null) {
    const { error } = await supabase
      .from("budgets")
      .delete()
      .eq("category_id", categoryId)
      .eq("period_type", periodType);
    if (error) return { ok: false, error: SAVE_ERROR };
  } else {
    let budgetable: boolean;
    try {
      budgetable = await isBudgetableCategory(supabase, categoryId);
    } catch {
      return { ok: false, error: SAVE_ERROR };
    }
    if (!budgetable) return { ok: false, error: "Solo puedes presupuestar rubros de gasto." };
    const { error } = await supabase.from("budgets").upsert(
      {
        category_id: categoryId,
        period_type: periodType,
        limit_cents: cents,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id,category_id,period_type" },
    );
    if (error) return { ok: false, error: SAVE_ERROR };
  }
  refresh();
  return { ok: true };
}

export async function createGoal(input: unknown): Promise<ActionResult> {
  const parsed = goalInputSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  // keepTarget solo aplica al editar: una meta nueva necesita su monto.
  const { targetCents } = parsed.data;
  if (targetCents === undefined) return { ok: false, error: TARGET_ERROR };
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("goals").insert({
    name: parsed.data.name,
    target_cents: targetCents,
    target_date: parsed.data.targetDate,
  });
  if (error) return { ok: false, error: SAVE_ERROR };
  refresh();
  return { ok: true };
}

export async function updateGoal(id: string, input: unknown): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: GOAL_NOT_FOUND };
  const parsed = goalInputSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("goals")
    .update({
      name: parsed.data.name,
      // undefined (modo privado, campo vacío): conserva la meta guardada.
      ...(parsed.data.targetCents !== undefined && { target_cents: parsed.data.targetCents }),
      target_date: parsed.data.targetDate,
    })
    .eq("id", parsedId.data)
    .select("id");
  if (error) return { ok: false, error: SAVE_ERROR };
  if (data.length === 0) return { ok: false, error: GOAL_NOT_FOUND };
  refresh();
  return { ok: true };
}

export async function setGoalArchived(id: string, archived: boolean): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success || typeof archived !== "boolean") {
    return { ok: false, error: GOAL_NOT_FOUND };
  }
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("goals")
    .update({ archived })
    .eq("id", parsedId.data)
    .select("id");
  if (error) return { ok: false, error: SAVE_ERROR };
  if (data.length === 0) return { ok: false, error: GOAL_NOT_FOUND };
  refresh();
  return { ok: true };
}

export async function deleteGoal(id: string): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: GOAL_NOT_FOUND };
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("goals")
    .delete()
    .eq("id", parsedId.data)
    .select("id");
  if (error) return { ok: false, error: SAVE_ERROR };
  if (data.length === 0) return { ok: false, error: GOAL_NOT_FOUND };
  refresh();
  return { ok: true };
}

/** Borra la meta y vuelve a /metas (su página ya no existe: evita pintar el 404). */
export async function deleteGoalAndLeave(id: string): Promise<ActionResult> {
  const result = await deleteGoal(id);
  if (result.ok) redirect("/metas");
  return result;
}

export async function addContribution(input: unknown): Promise<ActionResult> {
  const parsed = contributionInputSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  if (parsed.data.date > todayLocal()) return { ok: false, error: "La fecha no puede ser futura." };
  const supabase = await createServerSupabase();
  const { error } = await supabase.from("goal_contributions").insert({
    goal_id: parsed.data.goalId,
    amount_cents: parsed.data.amountCents,
    contributed_at: parsed.data.date,
  });
  // 23503: la meta no existe o es de otro usuario (clave foránea compuesta).
  if (error) return { ok: false, error: error.code === "23503" ? GOAL_NOT_FOUND : SAVE_ERROR };
  refresh();
  return { ok: true };
}

export async function deleteContribution(id: string): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: "Aporte no encontrado" };
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("goal_contributions")
    .delete()
    .eq("id", parsedId.data)
    .select("id");
  if (error) return { ok: false, error: SAVE_ERROR };
  if (data.length === 0) return { ok: false, error: "Aporte no encontrado" };
  refresh();
  return { ok: true };
}
