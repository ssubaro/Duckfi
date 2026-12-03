import type { ValesWindowProps } from "@/components/vales/ValesWindow";
import { budgetCells, type BudgetLine } from "@/lib/domain/budgets";
import { formatMXN } from "@/lib/domain/money";
import type { TxRow } from "@/lib/domain/transactions";

/**
 * vales.dat de Inicio: un renglón por rubro de vales (no archivado, de gasto). Con presupuesto
 * usa la línea de periodBudget (mayor uso primero); sin presupuesto muestra solo lo gastado con
 * Vales en el periodo, después y por nombre. Los montos salen ya formateados (enmascarados si `hidden`).
 */
export function valesView(input: {
  balanceCents: number;
  categories: readonly { id: string; name: string; colorIndex: number }[];
  valesLines: readonly BudgetLine[];
  /** Movimientos del periodo (se usan los de Vales). */
  rows: readonly TxRow[];
  hidden: boolean;
}): ValesWindowProps {
  const { hidden } = input;
  const byCategory = new Map(input.valesLines.map((l) => [l.categoryId, l]));
  const spent = new Map<string, number>();
  for (const r of input.rows) {
    if (r.kind !== "expense" || !r.voucher) continue;
    spent.set(r.categoryId, (spent.get(r.categoryId) ?? 0) + r.amountCents);
  }

  const budgeted: ValesWindowProps["rows"] = input.valesLines.map((l) => ({
    categoryId: l.categoryId,
    name: l.name,
    colorIndex: l.colorIndex,
    spentLabel: formatMXN(l.spentCents, { hidden }),
    limitLabel: formatMXN(l.limitCents, { hidden }),
    cells: budgetCells(l.pct),
    alert: l.status !== "ok",
  }));
  const unbudgeted: ValesWindowProps["rows"] = input.categories
    .filter((c) => !byCategory.has(c.id))
    .sort((a, b) => a.name.localeCompare(b.name, "es"))
    .map((c) => ({
      categoryId: c.id,
      name: c.name,
      colorIndex: c.colorIndex,
      spentLabel: formatMXN(spent.get(c.id) ?? 0, { hidden }),
      limitLabel: null,
      cells: null,
      alert: false,
    }));
  return {
    balanceLabel: formatMXN(input.balanceCents, { hidden }),
    rows: [...budgeted, ...unbudgeted],
  };
}
