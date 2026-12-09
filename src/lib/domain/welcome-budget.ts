import type { SchedulablePayment } from "./scheduled";

export const SAVINGS_PERCENT = 10;
const ROUND_CENTS = 10_000; // $100
const MAX_BUDGET_CENTS = 100_000_000; // $1,000,000

/** Suma mensual de pagos activos de ese tipo, sin cuentas de vales. */
export function fixedMonthlyCents(
  payments: readonly SchedulablePayment[],
  kind: "income" | "expense",
): number {
  return payments
    .filter((p) => p.status === "active" && p.kind === kind && !p.isVoucherAccount)
    .reduce((sum, p) => sum + p.amountCents * p.days.length, 0);
}

/** Ingreso mensual ÷ 2 − 10%, hacia abajo a múltiplos de $100; null si no hay sugerencia. */
export function suggestBudgetCents(monthlyIncomeCents: number): number | null {
  if (!(monthlyIncomeCents > 0)) return null;
  const raw = Math.floor((monthlyIncomeCents * (100 - SAVINGS_PERCENT)) / 200);
  const rounded = Math.floor(raw / ROUND_CENTS) * ROUND_CENTS;
  if (rounded <= 0) return null;
  return Math.min(rounded, MAX_BUDGET_CENTS);
}

export function fixedPerPeriodCents(monthlyCents: number): number {
  return Math.floor(monthlyCents / 2);
}
