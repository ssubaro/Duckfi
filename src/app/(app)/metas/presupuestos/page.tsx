import { Suspense } from "react";
import { listBudgets } from "@/lib/data/budgets";
import { listCategories } from "@/lib/data/catalog";
import { isPrivate } from "@/lib/data/prefs";
import { listVoucherCategoryIds } from "@/lib/data/vales";
import { effectiveLimits } from "@/lib/domain/budgets";
import { formatMXN } from "@/lib/domain/money";
import type { PeriodType } from "@/lib/domain/period";
import { SettingsHeader } from "../../ajustes/SettingsHeader";
import { BudgetsEditor, type BudgetEditorRow } from "./BudgetsEditor";

/** 150000 → "1500"; 150050 → "1500.50" (sin símbolo ni separadores, como BudgetSetting). */
function centsToInput(cents: number): string {
  const rest = cents % 100;
  return `${Math.floor(cents / 100)}${rest === 0 ? "" : `.${String(rest).padStart(2, "0")}`}`;
}

async function Editor() {
  const [budgets, categories, hidden, voucherCategoryIds] = await Promise.all([
    listBudgets(),
    listCategories(), // solo activos: los límites de un rubro archivado se conservan ocultos
    isPrivate(),
    listVoucherCategoryIds(),
  ]);

  const rows: BudgetEditorRow[] = categories
    .filter((c) => c.kind === "expense")
    .map((c) => {
      const own = budgets.filter((b) => b.categoryId === c.id);
      const field = (type: PeriodType) => {
        const mine = own.find((b) => b.periodType === type);
        if (mine) {
          // Modo privado: el límite no viaja al cliente; vacío y sin cambios no se guarda.
          return hidden
            ? { value: "", placeholder: "Oculto en modo privado" }
            : { value: centsToInput(mine.limitCents), placeholder: "Sin límite" };
        }
        const derived = effectiveLimits(own, type).get(c.id);
        return {
          value: "",
          placeholder: derived
            ? `Se calcula: ${formatMXN(derived.limitCents, { hidden })}`
            : "Sin límite",
        };
      };
      const q = field("quincena");
      const m = field("mes");
      return {
        categoryId: c.id,
        name: c.name,
        colorIndex: c.color_index,
        values: { quincena: q.value, mes: m.value },
        placeholders: { quincena: q.placeholder, mes: m.placeholder },
        voucher: voucherCategoryIds.has(c.id),
      };
    });

  return <BudgetsEditor rows={rows} />;
}

export default function PresupuestosPage() {
  return (
    <>
      <SettingsHeader title="Presupuestos" backHref="/metas" backLabel="Volver a Metas" />
      <Suspense fallback={<p className="text-sm text-(--muted)">Cargando presupuestos…</p>}>
        <Editor />
      </Suspense>
    </>
  );
}
