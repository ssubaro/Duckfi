import { installmentProgress } from "@/lib/domain/scheduled";
import type { ScheduledPaymentRow } from "./scheduled-queries";

export interface PaymentGroups {
  income: ScheduledPaymentRow[];
  subscriptions: ScheduledPaymentRow[];
  installments: ScheduledPaymentRow[];
}

function byActiveThenName(a: ScheduledPaymentRow, b: ScheduledPaymentRow): number {
  const rank = (r: ScheduledPaymentRow) => (r.status === "active" ? 0 : 1);
  return rank(a) - rank(b) || a.name.localeCompare(b.name, "es");
}

/**
 * Grupos de /ajustes/pagos: ingresos, suscripciones (gastos que no son MSI, incluye `other`) y MSI.
 * Excluye canceladas; pausadas y terminadas se quedan en su grupo, activas primero y luego por nombre.
 */
export function groupPayments(rows: readonly ScheduledPaymentRow[]): PaymentGroups {
  const groups: PaymentGroups = { income: [], subscriptions: [], installments: [] };
  for (const r of rows) {
    if (r.status === "cancelled") continue;
    if (r.kind === "income") groups.income.push(r);
    else if (r.type === "installment") groups.installments.push(r);
    else groups.subscriptions.push(r);
  }
  groups.income.sort(byActiveThenName);
  groups.subscriptions.sort(byActiveThenName);
  groups.installments.sort(byActiveThenName);
  return groups;
}

function daysLabel(days: readonly number[]): string {
  const [first, second] = days;
  return second === undefined || days.length === 1
    ? `Día ${first ?? ""}`
    : `Días ${days.slice(0, -1).join(", ")} y ${days[days.length - 1]}`;
}

/** Subtítulo de la fila. No lleva montos, así que `hidden` no lo cambia. */
export function paymentSubtitle(row: ScheduledPaymentRow, hidden: boolean): string {
  void hidden;
  const paused = row.status === "paused" ? " · en pausa" : "";
  if (row.installment) {
    const p = installmentProgress({
      total: row.installment.total,
      paidBefore: row.installment.paidBefore,
      paidCount: row.paidCount,
    });
    if (row.status === "finished" || p.finished) {
      return `${row.installment.total} de ${row.installment.total} · terminado`;
    }
    return `Pago ${p.current} de ${row.installment.total} · día ${row.days[0] ?? ""}${paused}`;
  }
  return `${daysLabel(row.days)} · ${row.mode === "auto" ? "automático" : "manual"}${paused}`;
}
