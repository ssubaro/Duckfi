import { localDateOf, type LocalDate } from "./period";

const DAY_MS = 86_400_000;
const toMs = (d: LocalDate) => Date.parse(`${d}T00:00:00Z`);

/** Calendar arithmetic on a date, in UTC (no time zone involved). */
export function addDays(d: LocalDate, n: number): LocalDate {
  return new Date(toMs(d) + n * DAY_MS).toISOString().slice(0, 10);
}

/** Habits can only be logged for today and yesterday. */
export function isLoggableDate(date: LocalDate, today: LocalDate): boolean {
  return date === today || date === addDays(today, -1);
}

/** `before`: consecutive done days ending yesterday; `doneToday`: whether today is done. */
export function streakParts(
  doneDates: readonly LocalDate[],
  today: LocalDate,
): { before: number; doneToday: boolean } {
  const done = new Set(doneDates);
  let before = 0;
  for (let d = addDays(today, -1); done.has(d); d = addDays(d, -1)) before++;
  return { before, doneToday: done.has(today) };
}

export function currentStreak(doneDates: readonly LocalDate[], today: LocalDate): number {
  const { before, doneToday } = streakParts(doneDates, today);
  return before + (doneToday ? 1 : 0);
}

export function bestStreak(doneDates: readonly LocalDate[]): number {
  const sorted = [...new Set(doneDates)].sort();
  let best = 0;
  let run = 0;
  let prev: LocalDate | null = null;
  for (const d of sorted) {
    run = prev !== null && addDays(prev, 1) === d ? run + 1 : 1;
    if (run > best) best = run;
    prev = d;
  }
  return best;
}

export function streakLabel(n: number): string {
  return n === 1 ? "1 día" : `${n} días`;
}

export interface HabitInfo {
  id: string;
  createdOn: LocalDate;
}
/** A log with `done = true`. */
export interface DoneLog {
  habitId: string;
  date: LocalDate;
}

export const HEATMAP_WEEKS = 12;
export type HeatLevel = 0 | 1 | 2 | 3 | null;

/** Weeks run Monday to Sunday; `end` is the Sunday of today's week. */
export function heatmapRange(today: LocalDate): { start: LocalDate; end: LocalDate } {
  const dow = new Date(toMs(today)).getUTCDay(); // 0 = Sunday
  const end = addDays(today, (7 - dow) % 7);
  return { start: addDays(end, -(HEATMAP_WEEKS * 7 - 1)), end };
}

export function heatmap(
  habits: readonly HabitInfo[],
  logs: readonly DoneLog[],
  today: LocalDate,
): { cells: { date: LocalDate; level: HeatLevel }[]; pct: number | null } {
  const { start } = heatmapRange(today);
  const yesterday = addDays(today, -1);
  const doneByHabit = new Map<string, Set<LocalDate>>();
  for (const h of habits) doneByHabit.set(h.id, new Set());
  for (const l of logs) doneByHabit.get(l.habitId)?.add(l.date);

  const cells: { date: LocalDate; level: HeatLevel }[] = [];
  let expected = 0;
  let done = 0;
  for (let i = 0; i < HEATMAP_WEEKS * 7; i++) {
    const date = addDays(start, i);
    let level: HeatLevel = null;
    if (date <= today) {
      let existing = 0;
      let doneCount = 0;
      for (const h of habits) {
        if (h.createdOn > date) continue;
        existing++;
        if (doneByHabit.get(h.id)?.has(date)) doneCount++;
      }
      if (existing > 0) {
        const ratio = doneCount / existing;
        level = doneCount === 0 ? 0 : ratio <= 1 / 3 ? 1 : ratio <= 2 / 3 ? 2 : 3;
        if (date <= yesterday) {
          expected += existing;
          done += doneCount;
        }
      }
    }
    cells.push({ date, level });
  }
  return { cells, pct: expected === 0 ? null : Math.round((done / expected) * 100) };
}

/** Done and expected habit-days from `from` to `to` (inclusive), counting each habit since it exists. */
function consistencyCounts(
  habits: readonly HabitInfo[],
  done: ReadonlySet<string>,
  from: LocalDate,
  to: LocalDate,
): { expected: number; done: number } {
  let expected = 0;
  let doneCount = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    for (const h of habits) {
      if (h.createdOn > d) continue;
      expected++;
      if (done.has(`${h.id}|${d}`)) doneCount++;
    }
  }
  return { expected, done: doneCount };
}

/**
 * Points between this month's consistency (day 1 to yesterday) and last month's (whole month).
 * Null when either has no expected habit-days (e.g. on day 1, or habits newer than last month).
 */
export function consistencyDelta(
  habits: readonly HabitInfo[],
  logs: readonly DoneLog[],
  today: LocalDate,
): number | null {
  const done = new Set(logs.map((l) => `${l.habitId}|${l.date}`));
  const monthStart = `${today.slice(0, 8)}01`;
  const prevEnd = addDays(monthStart, -1);
  const prevStart = `${prevEnd.slice(0, 8)}01`;
  const current = consistencyCounts(habits, done, monthStart, addDays(today, -1));
  const previous = consistencyCounts(habits, done, prevStart, prevEnd);
  if (current.expected === 0 || previous.expected === 0) return null;
  return Math.round((current.done / current.expected - previous.done / previous.expected) * 100);
}

/** "+8%", "−3%" (minus sign), "0%" or "—" without data. */
export function formatDelta(points: number | null): string {
  if (points === null) return "—";
  if (points > 0) return `+${points}%`;
  if (points < 0) return `−${Math.abs(points)}%`;
  return "0%";
}

export const HABIT_MONEY_MIN_DAYS = 14;

export type HabitMoneyResult =
  | { status: "insufficient"; reason: "days"; daysOfData: number }
  | { status: "insufficient"; reason: "contrast"; daysOfData: number }
  | {
      status: "ok";
      daysOfData: number;
      withDays: number;
      withoutDays: number;
      withAvgCents: number;
      withoutAvgCents: number;
      diffPct: number | null;
    };

export function habitMoney(input: {
  createdOn: LocalDate;
  doneDates: readonly LocalDate[];
  expenses: readonly { occurredAt: string; amountCents: number }[];
  windowStart: LocalDate;
  today: LocalDate;
}): HabitMoneyResult {
  const first = input.windowStart > input.createdOn ? input.windowStart : input.createdOn;
  const last = addDays(input.today, -1);
  const daysOfData = Math.max(0, Math.round((toMs(last) - toMs(first)) / DAY_MS) + 1);
  if (daysOfData < HABIT_MONEY_MIN_DAYS) {
    return { status: "insufficient", reason: "days", daysOfData };
  }

  const spentByDay = new Map<LocalDate, number>();
  for (const e of input.expenses) {
    const d = localDateOf(e.occurredAt);
    if (d < first || d > last) continue;
    spentByDay.set(d, (spentByDay.get(d) ?? 0) + e.amountCents);
  }
  const done = new Set(input.doneDates);
  let withDays = 0;
  let withTotal = 0;
  let withoutTotal = 0;
  for (let i = 0; i < daysOfData; i++) {
    const d = addDays(first, i);
    const spent = spentByDay.get(d) ?? 0;
    if (done.has(d)) {
      withDays++;
      withTotal += spent;
    } else {
      withoutTotal += spent;
    }
  }
  const withoutDays = daysOfData - withDays;
  if (withDays === 0 || withoutDays === 0) {
    return { status: "insufficient", reason: "contrast", daysOfData };
  }
  const withAvgCents = Math.round(withTotal / withDays);
  const withoutAvgCents = Math.round(withoutTotal / withoutDays);
  const diffPct =
    withAvgCents === 0
      ? withoutAvgCents === 0
        ? 0
        : null
      : Math.round(((withoutAvgCents - withAvgCents) / withAvgCents) * 100);
  return {
    status: "ok",
    daysOfData,
    withDays,
    withoutDays,
    withAvgCents,
    withoutAvgCents,
    diffPct,
  };
}

export function joinSpanish(names: readonly string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}`;
}

/** Copy without amounts, so it can show in private mode. */
export function habitMoneyText(
  r: HabitMoneyResult,
  habitName: string,
  categoryLabel: string,
): string {
  if (r.status === "insufficient") {
    if (r.reason === "days") {
      const missing = HABIT_MONEY_MIN_DAYS - r.daysOfData;
      const noun = missing === 1 ? "Falta 1 día" : `Faltan ${missing} días`;
      return `${noun} de datos para comparar (mínimo ${HABIT_MONEY_MIN_DAYS}).`;
    }
    return `Aún no hay días con y sin «${habitName}» para comparar.`;
  }
  if (r.diffPct === null) return `Los días con «${habitName}» no gastas en ${categoryLabel}.`;
  if (r.diffPct === 0) return `Gastas lo mismo en ${categoryLabel} con o sin «${habitName}».`;
  const dir = r.diffPct > 0 ? "más" : "menos";
  return `Los días sin «${habitName}» gastas ${Math.abs(r.diffPct)}% ${dir} en ${categoryLabel}.`;
}
