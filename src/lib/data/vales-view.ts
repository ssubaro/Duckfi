import type { ValesWindowProps } from "@/components/vales/ValesWindow";
import { budgetCells, budgetLines, type BudgetRow } from "@/lib/domain/budgets";
import { formatMXN } from "@/lib/domain/money";
import type { LocalDate } from "@/lib/domain/period";
import { renewalLabel } from "@/lib/domain/vales";

/**
 * vales.dat de Inicio: "Te quedan {restante} de {mensual}", la próxima renovación y un renglón por
 * rubro de vales (no archivado, de gasto). Con presupuesto `mes` usa su límite (mayor uso primero);
 * sin presupuesto muestra solo lo gastado en el mes de vales, después y por nombre. Los montos salen
 * ya formateados (enmascarados si `hidden`).
 */
export function valesView(input: {
  monthlyCents: number;
  spentCents: number;
  nextRenewal: LocalDate;
  categories: readonly { id: string; name: string; colorIndex: number }[];
  /** Presupuestos del usuario (se usa el límite efectivo de tipo `mes`). */
  budgets: readonly BudgetRow[];
  /** Gastado con vales por rubro en el mes de vales. */
  spentByCategory: ReadonlyMap<string, number>;
  hidden: boolean;
}): ValesWindowProps {
  const { hidden } = input;
  const remaining = input.monthlyCents - input.spentCents;
  const valesLines = budgetLines({
    rows: input.budgets,
    categories: input.categories.map((c) => ({ ...c, archived: false })),
    spentByCategory: input.spentByCategory,
    type: "mes",
    voucher: true,
  });
  const budgeted = new Set(valesLines.map((l) => l.categoryId));

  const withLimit: ValesWindowProps["rows"] = valesLines.map((l) => ({
    categoryId: l.categoryId,
    name: l.name,
    colorIndex: l.colorIndex,
    spentLabel: formatMXN(l.spentCents, { hidden }),
    limitLabel: formatMXN(l.limitCents, { hidden }),
    cells: budgetCells(l.pct),
    alert: l.status !== "ok",
  }));
  const withoutLimit: ValesWindowProps["rows"] = input.categories
    .filter((c) => !budgeted.has(c.id))
    .sort((a, b) => a.name.localeCompare(b.name, "es"))
    .map((c) => ({
      categoryId: c.id,
      name: c.name,
      colorIndex: c.colorIndex,
      spentLabel: formatMXN(input.spentByCategory.get(c.id) ?? 0, { hidden }),
      limitLabel: null,
      cells: null,
      alert: false,
    }));
  return {
    remainingLabel: `${formatMXN(remaining, { hidden })} de ${formatMXN(input.monthlyCents, { hidden })}`,
    tone: remaining < 0 ? "warn" : "ink",
    renewalText: renewalLabel(input.nextRenewal),
    rows: [...withLimit, ...withoutLimit],
  };
}
