import { localDateOf, shiftPeriod, type LocalDate, type Period, type PeriodType } from "./period";
import { totals, type TxRow } from "./transactions";

const MONTH_LABELS = [
  "ENE",
  "FEB",
  "MAR",
  "ABR",
  "MAY",
  "JUN",
  "JUL",
  "AGO",
  "SEP",
  "OCT",
  "NOV",
  "DIC",
];

export const monthLabel = (d: LocalDate) => MONTH_LABELS[Number(d.slice(5, 7)) - 1] ?? "";

/** "Q1 AGO" / "Q2 AGO" for a quincena. */
export function quincenaLabel(p: Period): string {
  const half = Number(p.start.slice(8, 10)) <= 15 ? "Q1" : "Q2";
  return `${half} ${monthLabel(p.start)}`;
}

/** `profiles.period_budget_cents` is per quincena; a month is twice that. */
export function periodBudgetCents(
  quincenaBudgetCents: number | null,
  type: PeriodType,
): number | null {
  if (quincenaBudgetCents === null) return null;
  return type === "mes" ? quincenaBudgetCents * 2 : quincenaBudgetCents;
}

const dayNumber = (d: LocalDate) => {
  const [y = 0, m = 1, day = 1] = d.split("-").map(Number);
  return Date.UTC(y, m - 1, day) / 86_400_000;
};

/** Days from `today` to the end of the period, both inclusive; at least 1. */
export function daysRemaining(p: Period, today: LocalDate): number {
  return Math.max(1, dayNumber(p.end) - dayNumber(today) + 1);
}

export function availableTodayCents(input: {
  budgetCents: number;
  spentCents: number;
  committedCents: number;
  daysLeft: number;
}): number {
  const { budgetCents, spentCents, committedCents, daysLeft } = input;
  return Math.trunc((budgetCents - spentCents - committedCents) / daysLeft);
}

export function savingsRate(incomeCents: number, expenseCents: number): number | null {
  if (incomeCents <= 0) return null;
  return Math.round(((incomeCents - expenseCents) / incomeCents) * 100);
}

export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / previous) * 100);
}

export interface CategorySlice {
  name: string;
  colorIndex: number;
  cents: number;
  pct: number;
}

/** Expense categories, largest first; the rest grouped as "Otros". Percentages sum to 100. */
export function categoryBreakdown(rows: TxRow[], top = 4): CategorySlice[] {
  const byCategory = new Map<string, { name: string; colorIndex: number; cents: number }>();
  for (const r of rows) {
    if (r.kind !== "expense") continue;
    const key = `${r.colorIndex}|${r.categoryName}`;
    const entry = byCategory.get(key);
    if (entry) entry.cents += r.amountCents;
    else
      byCategory.set(key, { name: r.categoryName, colorIndex: r.colorIndex, cents: r.amountCents });
  }
  const sorted = [...byCategory.values()].sort((a, b) => b.cents - a.cents);
  const total = sorted.reduce((sum, c) => sum + c.cents, 0);
  if (total === 0) return [];

  const slices = sorted.slice(0, top);
  const rest = sorted.slice(top);
  if (rest.length > 0) {
    slices.push({ name: "Otros", colorIndex: 4, cents: rest.reduce((s, c) => s + c.cents, 0) });
  }

  // Largest remainder method so the integer percentages add up to exactly 100.
  const exact = slices.map((s) => (s.cents * 100) / total);
  const pcts = exact.map(Math.floor);
  let missing = 100 - pcts.reduce((a, b) => a + b, 0);
  const order = exact
    .map((e, i) => ({ i, frac: e - Math.floor(e) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const { i } of order) {
    if (missing <= 0) break;
    pcts[i] = (pcts[i] ?? 0) + 1;
    missing--;
  }
  return slices.map((s, i) => ({ ...s, pct: pcts[i] ?? 0 }));
}

const inPeriod = (r: TxRow, p: Period) => {
  const d = localDateOf(r.occurredAt);
  return d >= p.start && d <= p.end;
};

/** Income/expense per calendar month ending at `endMonth`, oldest to newest. */
export function monthlyTrend(rows: TxRow[], endMonth: Period, months = 6) {
  const result: { label: string; incomeCents: number; expenseCents: number }[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const month = shiftPeriod(endMonth, -i);
    const { incomeCents, expenseCents } = totals(rows.filter((r) => inPeriod(r, month)));
    result.push({ label: monthLabel(month.start), incomeCents, expenseCents });
  }
  return result;
}

/** Savings rate per quincena ending at `endQuincena`, oldest to newest ("Q1 AGO"/"Q2 AGO"). */
export function quincenaSavings(rows: TxRow[], endQuincena: Period, count = 8) {
  const result: { label: string; rate: number | null }[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const q = shiftPeriod(endQuincena, -i);
    const { incomeCents, expenseCents } = totals(rows.filter((r) => inPeriod(r, q)));
    result.push({
      label: quincenaLabel(q),
      rate: savingsRate(incomeCents, expenseCents),
    });
  }
  return result;
}

const RELATIVE_SCALE = 1_000_000;

/**
 * Privacy mode: chart data that reaches the client must not carry amounts. Category slices
 * keep only their percentages; the trend is rescaled so its peak is 1,000,000 (same shape
 * and month-to-month changes, no real amounts).
 */
export function maskChartAmounts(data: {
  breakdown: CategorySlice[];
  trend: { label: string; incomeCents: number; expenseCents: number }[];
}) {
  const max = Math.max(0, ...data.trend.flatMap((t) => [t.incomeCents, t.expenseCents]));
  const scale = (v: number) => (max === 0 ? 0 : Math.round((v / max) * RELATIVE_SCALE));
  return {
    breakdown: data.breakdown.map((s) => ({ ...s, cents: 0 })),
    trend: data.trend.map((t) => ({
      label: t.label,
      incomeCents: scale(t.incomeCents),
      expenseCents: scale(t.expenseCents),
    })),
  };
}
