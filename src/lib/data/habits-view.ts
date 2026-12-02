import type { ChecklistItem } from "@/components/habits/HabitChecklist";
import type { HabitMoneyRow } from "@/components/habits/HabitsMoneyWindow";
import type { HeatmapProps } from "@/components/ui/Heatmap";
import {
  bestStreak,
  consistencyDelta,
  heatmap,
  heatmapRange,
  habitMoney,
  joinSpanish,
  streakParts,
} from "@/lib/domain/habits";
import { periodToUtcRange, type LocalDate } from "@/lib/domain/period";
import { listCategories } from "./catalog";
import { listDoneLogs, listExpensesByCategory, listHabits } from "./habits";

/** rachas.dat: longest current streak and record among active habits, and the month delta. */
export interface HabitStreakStats {
  current: number;
  best: number;
  delta: number | null;
}

export interface HabitsView {
  checklist: ChecklistItem[];
  heat: HeatmapProps;
  streaks: HabitStreakStats;
  money: HabitMoneyRow[];
}

/** Screen data for /habitos (and the hábitos_hoy window in Inicio), active habits only. */
export async function getHabitsView(today: LocalDate): Promise<HabitsView> {
  const [habits, categories] = await Promise.all([
    listHabits(),
    listCategories({ includeArchived: true }),
  ]);
  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const categoriesOf = (ids: string[]) =>
    ids.flatMap((id) => {
      const c = categoryById.get(id);
      return c ? [{ name: c.name, colorIndex: c.color_index }] : [];
    });
  const namesOf = (ids: string[]) => categoriesOf(ids).map((c) => c.name);

  const linkedIds = [...new Set(habits.flatMap((h) => h.categoryIds))];
  const { start: windowStart } = heatmapRange(today);
  // De windowStart 00:00 a mañana 00:00, hora de CDMX.
  const range = periodToUtcRange({ type: "mes", start: windowStart, end: today });
  const [logs, expenses] = await Promise.all([
    listDoneLogs(habits.map((h) => h.id)),
    linkedIds.length > 0 ? listExpensesByCategory(linkedIds, range) : Promise.resolve([]),
  ]);

  const doneDates = new Map<string, LocalDate[]>(habits.map((h) => [h.id, []]));
  for (const l of logs) doneDates.get(l.habitId)?.push(l.date);
  const datesOf = (id: string) => doneDates.get(id) ?? [];

  const checklist: ChecklistItem[] = habits.map((h) => {
    const { before, doneToday } = streakParts(datesOf(h.id), today);
    return {
      id: h.id,
      name: h.name,
      categories: categoriesOf(h.categoryIds),
      doneToday,
      streakBefore: before,
    };
  });

  const streaks: HabitStreakStats = {
    current: Math.max(0, ...checklist.map((c) => c.streakBefore + (c.doneToday ? 1 : 0))),
    best: Math.max(0, ...habits.map((h) => bestStreak(datesOf(h.id)))),
    delta: consistencyDelta(habits, logs, today),
  };

  const money: HabitMoneyRow[] = habits
    .filter((h) => h.categoryIds.length > 0)
    .map((h) => {
      const linked = new Set(h.categoryIds);
      return {
        habitId: h.id,
        habitName: h.name,
        categoryLabel: joinSpanish(namesOf(h.categoryIds)),
        result: habitMoney({
          createdOn: h.createdOn,
          doneDates: datesOf(h.id),
          expenses: expenses.filter((e) => linked.has(e.categoryId)),
          windowStart,
          today,
        }),
      };
    });

  return { checklist, heat: heatmap(habits, logs, today), streaks, money };
}
