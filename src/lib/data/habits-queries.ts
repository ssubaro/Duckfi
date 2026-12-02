// Consultas puras (reciben el cliente): se prueban contra Supabase local sin cookies de Next.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { DoneLog } from "@/lib/domain/habits";
import { localDateOf, type LocalDate } from "@/lib/domain/period";
import type { Database } from "@/lib/supabase/database.types";

type Client = SupabaseClient<Database>;

export interface Habit {
  id: string;
  name: string;
  active: boolean;
  sortOrder: number;
  createdOn: LocalDate;
  categoryIds: string[];
}

export interface HabitExpense {
  categoryId: string;
  occurredAt: string;
  amountCents: number;
}

// El API de Supabase corta cada respuesta en max_rows = 1000.
const PAGE_SIZE = 1000;

export async function fetchHabits(
  client: Client,
  opts: { includeInactive?: boolean } = {},
): Promise<Habit[]> {
  let query = client
    .from("habits")
    .select("id, name, active, sort_order, created_at, habit_categories(category_id)");
  if (!opts.includeInactive) query = query.eq("active", true);
  const { data, error } = await query.order("sort_order").order("created_at");
  if (error) throw new Error(`No se pudieron cargar los hábitos: ${error.message}`);
  return data.map((h) => ({
    id: h.id,
    name: h.name,
    active: h.active,
    sortOrder: h.sort_order,
    createdOn: localDateOf(h.created_at),
    categoryIds: h.habit_categories.map((c) => c.category_id),
  }));
}

export async function fetchDoneLogs(client: Client, habitIds: string[]): Promise<DoneLog[]> {
  if (habitIds.length === 0) return [];
  const logs: DoneLog[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await client
      .from("habit_logs")
      .select("habit_id, date")
      .in("habit_id", habitIds)
      .eq("done", true)
      .order("habit_id")
      .order("date")
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(`No se pudieron cargar los registros: ${error.message}`);
    for (const row of data) logs.push({ habitId: row.habit_id, date: row.date });
    if (data.length < PAGE_SIZE) return logs;
  }
}

export async function fetchExpensesByCategory(
  client: Client,
  categoryIds: string[],
  range: { from: string; to: string },
): Promise<HabitExpense[]> {
  if (categoryIds.length === 0) return [];
  const expenses: HabitExpense[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await client
      .from("transactions")
      .select("id, category_id, occurred_at, amount_cents")
      .eq("kind", "expense")
      .in("category_id", categoryIds)
      .gte("occurred_at", range.from)
      .lt("occurred_at", range.to)
      .order("occurred_at")
      .order("id")
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw new Error(`No se pudieron cargar los gastos: ${error.message}`);
    for (const row of data) {
      expenses.push({
        categoryId: row.category_id,
        occurredAt: row.occurred_at,
        amountCents: row.amount_cents,
      });
    }
    if (data.length < PAGE_SIZE) return expenses;
  }
}
