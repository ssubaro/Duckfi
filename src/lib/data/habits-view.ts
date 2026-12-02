import type { ChecklistItem } from "@/components/habits/HabitChecklist";
import type { HabitMoneyRow } from "@/components/habits/HabitsMoneyWindow";
import type { HeatmapProps } from "@/components/ui/Heatmap";
import {
  bestStreak,
  heatmap,
  heatmapRange,
  habitMoney,
  joinSpanish,
  streakParts,
} from "@/lib/domain/habits";
import { periodToUtcRange, type LocalDate } from "@/lib/domain/period";
import { listCategories } from "./catalog";
import { listDoneLogs, listExpensesByCategory, listHabits } from "./habits";

export interface HabitStreakRow {
  id: string;
  name: string;
  current: number;
  best: number;
}

export interface HabitsView {
  checklist: ChecklistItem[];
  heat: HeatmapProps;
  streaks: HabitStreakRow[];
  money: HabitMoneyRow[];
}

/** Screen data for /habitos (and the hábitos_hoy window in Inicio), active habits only. */
export async function getHabitsView(today: LocalDate): Promise<HabitsView> {
  const [habits, categories] = await Promise.all([
    listHabits(),
    listCategories({ includeArchived: true }),
  ]);
  const categoryName = new Map(categories.map((c) => [c.id, c.name]));
  const namesOf = (ids: string[]) =>
    ids.map((id) => categoryName.get(id)).filter((n): n is string => n !== undefined);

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
      categoryNames: namesOf(h.categoryIds),
      doneToday,
      streakBefore: before,
    };
  });

  const streaks: HabitStreakRow[] = checklist.map((c) => ({
    id: c.id,
    name: c.name,
    current: c.streakBefore + (c.doneToday ? 1 : 0),
    best: bestStreak(datesOf(c.id)),
  }));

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
