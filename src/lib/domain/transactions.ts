import { localDateOf, type LocalDate } from "./period";

export interface TxRow {
  id: string;
  kind: "income" | "expense";
  amountCents: number;
  /** ISO instant. */
  occurredAt: string;
  note: string | null;
  source: "web" | "api" | "scheduled";
  categoryId: string;
  categoryName: string;
  colorIndex: number;
  accountName: string;
  /** true si la cuenta es de vales: no es dinero libre. */
  voucher: boolean;
}

export type TxFilter = "todos" | "gastos" | "ingresos" | "iphone";

export const TX_FILTERS: readonly TxFilter[] = ["todos", "gastos", "ingresos", "iphone"];

const fold = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

/** Filters by kind/source and by a free-text query over note and category (accent/case-insensitive). */
export function filterTransactions(rows: TxRow[], filter: TxFilter, query: string): TxRow[] {
  const q = fold(query.trim());
  return rows.filter((r) => {
    if (filter === "gastos" && r.kind !== "expense") return false;
    if (filter === "ingresos" && r.kind !== "income") return false;
    if (filter === "iphone" && r.source !== "api") return false;
    if (q === "") return true;
    return fold(`${r.note ?? ""} ${r.categoryName}`).includes(q);
  });
}

/** Groups by Mexico City day; days descending, rows descending by time. */
export function groupByLocalDay(rows: TxRow[]): { date: LocalDate; rows: TxRow[] }[] {
  const sorted = [...rows].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  const groups = new Map<LocalDate, TxRow[]>();
  for (const r of sorted) {
    const date = localDateOf(r.occurredAt);
    const list = groups.get(date);
    if (list) list.push(r);
    else groups.set(date, [r]);
  }
  return [...groups].map(([date, list]) => ({ date, rows: list }));
}

/** Filas que no son de vales: las únicas que cuentan para el dinero libre. */
export function freeRows(rows: readonly TxRow[]): TxRow[] {
  return rows.filter((r) => !r.voucher);
}

export function totals(rows: TxRow[]): { incomeCents: number; expenseCents: number } {
  let incomeCents = 0;
  let expenseCents = 0;
  for (const r of rows) {
    if (r.kind === "income") incomeCents += r.amountCents;
    else expenseCents += r.amountCents;
  }
  return { incomeCents, expenseCents };
}

const WEEKDAYS = ["dom", "lun", "mar", "mie", "jue", "vie", "sab"];
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** Day window title, e.g. `lun_14_dic` (lowercase, no accents). */
export function dayTitle(date: LocalDate): string {
  const [y = 0, m = 1, d = 1] = date.split("-").map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${weekday}_${d}_${MONTHS[m - 1]}`;
}
