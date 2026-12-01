"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionResult } from "@/lib/action-result";
import { isLoggableDate } from "@/lib/domain/habits";
import { todayLocal } from "@/lib/domain/period";
import { createServerSupabase } from "@/lib/supabase/server";
import { habitInputSchema, habitLogInputSchema } from "@/lib/validation/habit";

const SAVE_ERROR = "No se guardó. Intenta de nuevo.";
const NOT_FOUND = "Hábito no encontrado";
const idSchema = z.uuid();
/** `p_id` acepta null en SQL (crear), pero los tipos generados lo piden como string. */
const NEW_HABIT = null as unknown as string;

function invalid(error: z.ZodError): ActionResult {
  return { ok: false, error: error.issues[0]?.message ?? "Datos inválidos" };
}

function refresh(): void {
  revalidatePath("/habitos", "layout");
  revalidatePath("/");
}

async function saveHabit(id: string | null, input: unknown): Promise<ActionResult> {
  const parsed = habitInputSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createServerSupabase();
  const { data, error } = await supabase.rpc("save_habit", {
    p_id: id ?? NEW_HABIT,
    p_name: parsed.data.name,
    p_category_ids: parsed.data.categoryIds,
  });
  if (error) {
    return {
      ok: false,
      error: error.code === "22023" ? "Solo puedes vincular rubros de gasto." : SAVE_ERROR,
    };
  }
  if (id !== null && data === null) return { ok: false, error: NOT_FOUND };
  refresh();
  return { ok: true };
}

export async function createHabit(input: unknown): Promise<ActionResult> {
  return saveHabit(null, input);
}

export async function updateHabit(id: string, input: unknown): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: NOT_FOUND };
  return saveHabit(parsedId.data, input);
}

export async function setHabitActive(id: string, active: boolean): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success || typeof active !== "boolean") return { ok: false, error: NOT_FOUND };
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("habits")
    .update({ active })
    .eq("id", parsedId.data)
    .select("id");
  if (error) return { ok: false, error: SAVE_ERROR };
  if (data.length === 0) return { ok: false, error: NOT_FOUND };
  refresh();
  return { ok: true };
}

export async function deleteHabit(id: string): Promise<ActionResult> {
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) return { ok: false, error: NOT_FOUND };
  const supabase = await createServerSupabase();
  const { data, error } = await supabase
    .from("habits")
    .delete()
    .eq("id", parsedId.data)
    .select("id");
  if (error) return { ok: false, error: SAVE_ERROR };
  if (data.length === 0) return { ok: false, error: NOT_FOUND };
  refresh();
  return { ok: true };
}

export async function setHabitLog(input: unknown): Promise<ActionResult> {
  const parsed = habitLogInputSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { habitId, date, done } = parsed.data;
  if (!isLoggableDate(date, todayLocal())) return { ok: false, error: "Solo puedes marcar hoy." };
  const supabase = await createServerSupabase();
  const { error } = await supabase
    .from("habit_logs")
    .upsert({ habit_id: habitId, date, done }, { onConflict: "habit_id,date" });
  if (error) return { ok: false, error: SAVE_ERROR };
  refresh();
  return { ok: true };
}
