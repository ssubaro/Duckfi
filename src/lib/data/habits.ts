import { connection } from "next/server";
import type { DoneLog } from "@/lib/domain/habits";
import { createServerSupabase } from "@/lib/supabase/server";
import {
  fetchDoneLogs,
  fetchExpensesByCategory,
  fetchHabits,
  type Habit,
  type HabitExpense,
} from "./habits-queries";

export type { Habit, HabitExpense };

// Igual que catalog.ts: connection() fija la lectura de la sesión al momento de la petición.
async function serverClient() {
  await connection();
  return createServerSupabase();
}

export async function listHabits(opts?: { includeInactive?: boolean }): Promise<Habit[]> {
  return fetchHabits(await serverClient(), opts);
}

export async function listDoneLogs(habitIds: string[]): Promise<DoneLog[]> {
  return fetchDoneLogs(await serverClient(), habitIds);
}

export async function listExpensesByCategory(
  categoryIds: string[],
  range: { from: string; to: string },
): Promise<HabitExpense[]> {
  return fetchExpensesByCategory(await serverClient(), categoryIds, range);
}
