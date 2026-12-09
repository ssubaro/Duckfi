import type { LocalDate } from "./period";

export type PaymentKind = "income" | "expense";
export type PaymentType = "salary" | "subscription" | "installment" | "other";
export type PaymentMode = "auto" | "manual";
export type PaymentStatus = "active" | "paused" | "cancelled" | "finished";
export type OccurrenceStatus = "pending" | "paid" | "skipped";

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * Fechas en que caen los días `days` entre `from` y `to` (ambos incluidos),
 * ordenadas y sin repetir. Un día mayor al largo del mes se recorta al último.
 */
export function occurrenceDates(
  days: readonly number[],
  from: LocalDate,
  to: LocalDate,
): LocalDate[] {
  if (from > to) return [];
  const [fy = 0, fm = 1] = from.split("-").map(Number);
  const [ty = 0, tm = 1] = to.split("-").map(Number);
  const found = new Set<LocalDate>();
  let year = fy;
  let month = fm;
  while (year < ty || (year === ty && month <= tm)) {
    const last = daysInMonth(year, month);
    for (const day of days) {
      const date = `${year}-${pad(month)}-${pad(Math.min(day, last))}`;
      if (date >= from && date <= to) found.add(date);
    }
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return [...found].sort();
}

/** Reparte el total en `count` cuotas; el residuo va a la última. */
export function installmentAmounts(totalCents: number, count: number): number[] {
  const base = Math.floor(totalCents / count);
  const amounts = Array<number>(count).fill(base);
  amounts[count - 1] = totalCents - base * (count - 1);
  return amounts;
}

export function installmentProgress(input: {
  total: number;
  paidBefore: number;
  paidCount: number;
}): { done: number; current: number; remaining: number; finished: boolean } {
  const done = input.paidBefore + input.paidCount;
  return {
    done,
    current: Math.min(input.total, done + 1),
    remaining: Math.max(0, input.total - done),
    finished: done >= input.total,
  };
}
