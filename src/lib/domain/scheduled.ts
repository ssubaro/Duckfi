import type { LocalDate, Period } from "./period";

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

export interface SchedulablePayment {
  id: string;
  name: string;
  kind: PaymentKind;
  type: PaymentType;
  amountCents: number;
  days: readonly number[];
  mode: PaymentMode;
  status: PaymentStatus;
  generatedThrough: LocalDate;
  isVoucherAccount: boolean;
  installment: {
    total: number;
    paidBefore: number;
    totalCents: number;
    /** Cuotas ya generadas (paid + pending) en todo el historial; sin él se cuentan las ocurrencias recibidas. */
    generatedCount?: number;
  } | null;
}

export interface ScheduledOccurrence {
  id: string;
  paymentId: string;
  dueDate: LocalDate;
  amountCents: number;
  status: OccurrenceStatus;
}

export interface UpcomingItem {
  key: string;
  paymentId: string;
  occurrenceId: string | null;
  name: string;
  kind: PaymentKind;
  amountCents: number;
  dueDate: LocalDate;
  mode: PaymentMode;
  actionable: boolean;
  overdue: boolean;
}

function addDays(date: LocalDate, delta: number): LocalDate {
  const [y = 0, m = 1, d = 1] = date.split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + delta));
  return `${next.getUTCFullYear()}-${pad(next.getUTCMonth() + 1)}-${pad(next.getUTCDate())}`;
}

/**
 * Cobros aún no generados de un pago activo entre `from` y `to` (siempre
 * posteriores a `generatedThrough`). En un MSI se limita a las cuotas que
 * faltan por generar y cada fecha lleva el monto de su cuota (residuo al final).
 */
function projectedCharges(
  payment: SchedulablePayment,
  occurrences: readonly ScheduledOccurrence[],
  from: LocalDate,
  to: LocalDate,
): { dueDate: LocalDate; amountCents: number }[] {
  if (payment.status !== "active") return [];
  const start = addDays(payment.generatedThrough, 1);
  const taken = new Set(
    occurrences.filter((o) => o.paymentId === payment.id).map((o) => o.dueDate),
  );
  const dates = occurrenceDates(payment.days, start > from ? start : from, to).filter(
    (d) => !taken.has(d),
  );
  const plan = payment.installment;
  if (!plan) return dates.map((dueDate) => ({ dueDate, amountCents: payment.amountCents }));

  const generated =
    plan.generatedCount ??
    occurrences.filter(
      (o) => o.paymentId === payment.id && (o.status === "paid" || o.status === "pending"),
    ).length;
  const used = plan.paidBefore + generated;
  const amounts = installmentAmounts(plan.totalCents, plan.total);
  const result: { dueDate: LocalDate; amountCents: number }[] = [];
  for (const [i, dueDate] of dates.entries()) {
    const amountCents = amounts[used + i];
    if (amountCents === undefined) break;
    result.push({ dueDate, amountCents });
  }
  return result;
}

/**
 * Gasto ya comprometido (no anotado todavía) dentro del periodo: ocurrencias
 * pendientes más cobros por generar. Sin ingresos ni cuentas de vales.
 */
export function committedCents(input: {
  payments: readonly SchedulablePayment[];
  occurrences: readonly ScheduledOccurrence[];
  period: Period;
  today: LocalDate;
}): number {
  const { payments, occurrences, period, today } = input;
  if (period.end < today) return 0;
  let total = 0;
  for (const payment of payments) {
    if (payment.kind !== "expense" || payment.isVoucherAccount) continue;
    if (payment.status === "cancelled") continue;
    const own = occurrences.filter((o) => o.paymentId === payment.id);
    for (const o of own) {
      if (o.status === "pending" && o.dueDate >= period.start && o.dueDate <= period.end) {
        total += o.amountCents;
      }
    }
    for (const c of projectedCharges(payment, own, period.start, period.end)) {
      total += c.amountCents;
    }
  }
  return total;
}

/** Pagos de los próximos `days` días (7 por defecto) más los vencidos sin atender. */
export function upcomingItems(input: {
  payments: readonly SchedulablePayment[];
  occurrences: readonly ScheduledOccurrence[];
  today: LocalDate;
  days?: number;
}): UpcomingItem[] {
  const { payments, occurrences, today } = input;
  const limit = addDays(today, input.days ?? 7);
  const items: UpcomingItem[] = [];
  for (const payment of payments) {
    if (payment.status === "cancelled") continue;
    // Un ingreso automático se anota solo: únicamente avisa el manual.
    if (payment.kind === "income" && payment.mode === "auto") continue;
    const own = occurrences.filter((o) => o.paymentId === payment.id);
    const base = {
      paymentId: payment.id,
      name: payment.name,
      kind: payment.kind,
      mode: payment.mode,
    };
    for (const o of own) {
      if (o.status !== "pending" || o.dueDate > limit) continue;
      items.push({
        ...base,
        key: o.id,
        occurrenceId: o.id,
        amountCents: o.amountCents,
        dueDate: o.dueDate,
        actionable: true,
        overdue: o.dueDate < today,
      });
    }
    for (const c of projectedCharges(payment, own, today, limit)) {
      items.push({
        ...base,
        key: `${payment.id}:${c.dueDate}`,
        occurrenceId: null,
        amountCents: c.amountCents,
        dueDate: c.dueDate,
        actionable: false,
        overdue: c.dueDate < today,
      });
    }
  }
  return items.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name));
}
