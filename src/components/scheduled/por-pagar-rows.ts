import { formatMXN } from "@/lib/domain/money";
import type { LocalDate } from "@/lib/domain/period";
import type { PaymentKind, PaymentMode, UpcomingItem } from "@/lib/domain/scheduled";

/** Fila de "Por pagar" lista para el cliente: sin montos crudos (modo privado). */
export interface PorPagarRow {
  key: string;
  occurrenceId: string | null;
  name: string;
  kind: PaymentKind;
  amountLabel: string;
  dueLabel: string;
  overdue: boolean;
  actionable: boolean;
  mode: PaymentMode;
}

const WEEKDAYS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"] as const;
const MONTHS = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
] as const;

function parts(date: LocalDate): { y: number; m: number; d: number } {
  const [y = 0, m = 1, d = 1] = date.split("-").map(Number);
  return { y, m, d };
}

function dayNumber(date: LocalDate): number {
  const { y, m, d } = parts(date);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

/** "Hoy", "Mañana", "Vie 11 dic" y, si ya pasó, "Vencido · 7 dic". */
export function dueLabel(date: LocalDate, today: LocalDate): string {
  const { y, m, d } = parts(date);
  const short = `${d} ${MONTHS[m - 1]}`;
  const diff = dayNumber(date) - dayNumber(today);
  if (diff < 0) return `Vencido · ${short}`;
  if (diff === 0) return "Hoy";
  if (diff === 1) return "Mañana";
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${weekday} ${short}`;
}

export function porPagarRows(
  items: readonly UpcomingItem[],
  today: LocalDate,
  hidden: boolean,
): PorPagarRow[] {
  return items.map((i) => ({
    key: i.key,
    occurrenceId: i.occurrenceId,
    name: i.name,
    kind: i.kind,
    amountLabel: formatMXN(i.amountCents, { hidden }),
    dueLabel: dueLabel(i.dueDate, today),
    overdue: i.overdue,
    actionable: i.actionable,
    mode: i.mode,
  }));
}
