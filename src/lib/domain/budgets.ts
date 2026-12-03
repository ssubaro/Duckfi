import { periodBudgetCents } from "./dashboard";
import { formatMXN } from "./money";
import type { PeriodType } from "./period";

export interface BudgetRow {
  categoryId: string;
  periodType: PeriodType;
  limitCents: number;
}

export interface BudgetCategory {
  id: string;
  name: string;
  colorIndex: number;
  archived: boolean;
}

export type BudgetStatus = "ok" | "cerca" | "excedido";

export interface BudgetLine {
  categoryId: string;
  name: string;
  colorIndex: number;
  limitCents: number;
  spentCents: number;
  pct: number;
  status: BudgetStatus;
  derived: boolean;
  /** Rubro de vales: solo cuenta lo gastado con Vales y no suma al presupuesto libre. */
  voucher: boolean;
}

/**
 * Limit per category for a period type. A category's own limit wins; otherwise it is derived
 * from the other type (month = 2 x quincena, quincena = floor(month / 2)).
 */
export function effectiveLimits(
  rows: readonly BudgetRow[],
  type: PeriodType,
): Map<string, { limitCents: number; derived: boolean }> {
  const result = new Map<string, { limitCents: number; derived: boolean }>();
  for (const r of rows) {
    if (r.periodType === type) {
      result.set(r.categoryId, { limitCents: r.limitCents, derived: false });
    }
  }
  for (const r of rows) {
    if (r.periodType === type || result.has(r.categoryId)) continue;
    const limitCents = type === "mes" ? r.limitCents * 2 : Math.floor(r.limitCents / 2);
    result.set(r.categoryId, { limitCents, derived: true });
  }
  return result;
}

export function budgetLines(input: {
  rows: readonly BudgetRow[];
  categories: readonly BudgetCategory[];
  spentByCategory: ReadonlyMap<string, number>;
  type: PeriodType;
  voucher?: boolean;
}): BudgetLine[] {
  const limits = effectiveLimits(input.rows, input.type);
  const lines: BudgetLine[] = [];
  for (const c of input.categories) {
    const limit = limits.get(c.id);
    if (c.archived || !limit || limit.limitCents <= 0) continue;
    const spentCents = input.spentByCategory.get(c.id) ?? 0;
    const pct = Math.floor((spentCents * 100) / limit.limitCents);
    const status: BudgetStatus =
      spentCents > limit.limitCents
        ? "excedido"
        : spentCents * 100 >= 80 * limit.limitCents
          ? "cerca"
          : "ok";
    lines.push({
      categoryId: c.id,
      name: c.name,
      colorIndex: c.colorIndex,
      limitCents: limit.limitCents,
      spentCents,
      pct,
      status,
      derived: limit.derived,
      voucher: input.voucher ?? false,
    });
  }
  return lines.sort((a, b) => b.pct - a.pct || a.name.localeCompare(b.name, "es"));
}

export function budgetLabel(line: BudgetLine): string {
  if (line.status === "ok") return `${line.pct}%`;
  return `${line.pct}% · ${line.status}`;
}

export function budgetAlert(line: BudgetLine, hidden: boolean): string | null {
  if (line.status === "excedido") {
    return `Excedido por ${formatMXN(line.spentCents - line.limitCents, { hidden })}`;
  }
  if (line.status === "cerca") {
    return `Quedan ${formatMXN(line.limitCents - line.spentCents, { hidden })}`;
  }
  return null;
}

/** Filled cells (of 10) in the usage bar. */
export function budgetCells(pct: number): number {
  return Math.round(Math.min(pct, 100) / 10);
}

export function resolvePeriodBudget(input: {
  lines: readonly BudgetLine[];
  profileQuincenaCents: number | null;
  type: PeriodType;
}): { cents: number | null; source: "categories" | "profile" | "none" } {
  if (input.lines.length > 0) {
    return { cents: input.lines.reduce((s, l) => s + l.limitCents, 0), source: "categories" };
  }
  const cents = periodBudgetCents(input.profileQuincenaCents, input.type);
  return cents === null ? { cents: null, source: "none" } : { cents, source: "profile" };
}

export function budgetStack(input: {
  lines: readonly BudgetLine[];
  totalExpenseCents: number;
  budgetCents: number;
}): {
  segments: { label: string; colorIndex: number | null; widthPct: number }[];
  remainingCents: number;
  usedPct: number;
} {
  const { lines, totalExpenseCents, budgetCents } = input;
  const base = Math.max(budgetCents, totalExpenseCents, 1);
  const width = (cents: number) => Math.round((cents * 1000) / base) / 10;
  const segments: { label: string; colorIndex: number | null; widthPct: number }[] = lines
    .filter((l) => l.spentCents > 0)
    .map((l) => ({ label: l.name, colorIndex: l.colorIndex, widthPct: width(l.spentCents) }));
  const unbudgeted = totalExpenseCents - lines.reduce((s, l) => s + l.spentCents, 0);
  if (unbudgeted > 0) {
    segments.push({ label: "Sin presupuesto", colorIndex: null, widthPct: width(unbudgeted) });
  }
  return {
    segments,
    remainingCents: budgetCents - totalExpenseCents,
    usedPct: budgetCents > 0 ? Math.floor((totalExpenseCents * 100) / budgetCents) : 0,
  };
}

/** "Para metas": income minus expenses minus goal contributions of the period. */
export function paraMetasCents(
  incomeCents: number,
  expenseCents: number,
  contributedCents: number,
): number {
  return incomeCents - expenseCents - contributedCents;
}
