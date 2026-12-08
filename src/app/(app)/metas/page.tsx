import { Suspense } from "react";
import { BudgetsWindow } from "@/components/budgets/BudgetsWindow";
import { GoalsWindow } from "@/components/goals/GoalsWindow";
import { EyeButton } from "@/components/ui/EyeButton";
import { Segmented } from "@/components/ui/Segmented";
import { getProfile } from "@/lib/data/catalog";
import { getBudgetsView, getGoalsView } from "@/lib/data/metas-view";
import { isPrivate } from "@/lib/data/prefs";
import { periodContaining, periodLabel, todayLocal, type PeriodType } from "@/lib/domain/period";
import { parsePeriodType } from "@/lib/domain/period-query";
import { MetasHero } from "./MetasHero";

function first(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

const href = (type: PeriodType) => `/metas?type=${type}`;

/** El ojo depende de la cookie de la sesión: se lee por petición (como HeaderActions). */
async function Eye() {
  return <EyeButton hidden={await isPrivate()} />;
}

async function Content({ searchParams }: { searchParams: PageProps<"/metas">["searchParams"] }) {
  const params = await searchParams;
  const [profile, hidden] = await Promise.all([getProfile(), isPrivate()]);
  // isPrivate() ya llamó a connection(): "hoy" es el de la petición, no el del prerender.
  const today = todayLocal();
  const type = parsePeriodType(
    first(params.type),
    profile.default_period === "mes" ? "mes" : "quincena",
  );
  // Siempre el periodo actual: los presupuestos no tienen historial.
  const period = periodContaining(today, type);
  const [budgets, goals] = await Promise.all([
    getBudgetsView(period, today, hidden),
    getGoalsView(today, hidden),
  ]);

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <Segmented
          name="Periodo"
          value={type}
          options={[
            { value: "quincena", label: "Quincena" },
            { value: "mes", label: "Mes" },
          ]}
          hrefs={{ quincena: href("quincena"), mes: href("mes") }}
        />
        <span className="text-[13px] font-semibold">{periodLabel(period)}</span>
      </div>
      <MetasHero source={budgets.budget.source} {...budgets.hero} segments={budgets.stack} />
      <BudgetsWindow rows={budgets.lines} />
      <GoalsWindow
        totalLabel={goals.totalLabel}
        goals={goals.goals}
        archivedCount={goals.archivedCount}
      />
    </>
  );
}

export default function MetasPage(props: PageProps<"/metas">) {
  return (
    // gap 12px entre filas del encabezado y entre ventanas, como el mockup (main usa 20px).
    <div className="flex flex-col gap-3">
      <header className="flex items-center justify-between gap-3">
        <h1 className="text-[26px] leading-tight font-bold">Presupuestos y metas</h1>
        <Suspense fallback={<span aria-hidden="true" className="size-11 shrink-0" />}>
          <Eye />
        </Suspense>
      </header>
      <Suspense fallback={<p className="text-sm text-(--muted)">Cargando…</p>}>
        <Content searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}
