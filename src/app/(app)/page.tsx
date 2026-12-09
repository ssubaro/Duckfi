import Link from "next/link";
import { Suspense } from "react";
import { DuckMark } from "@/components/ui/DuckMark";
import { IconButton } from "@/components/ui/IconButton";
import { GearIcon } from "@/components/ui/NavIcons";
import { PeriodNav } from "@/components/ui/PeriodNav";
import { Segmented } from "@/components/ui/Segmented";
import { listBudgets } from "@/lib/data/budgets";
import { porPagarRows } from "@/components/scheduled/por-pagar-rows";
import { listScheduled } from "@/lib/data/scheduled";
import { getValesMonth, listVoucherCategoryIds } from "@/lib/data/vales";
import { valesView } from "@/lib/data/vales-view";
import { getProfile, listCategories } from "@/lib/data/catalog";
import { listContributions } from "@/lib/data/goals";
import { getHabitsView } from "@/lib/data/habits-view";
import { budgetCellsView, periodBudget } from "@/lib/data/metas-view";
import { isPrivate } from "@/lib/data/prefs";
import { listTransactionRows } from "@/lib/data/transactions";
import { getLayout } from "@/lib/data/ui-prefs";
import {
  availableTodayCents,
  categoryBreakdown,
  daysRemaining,
  maskChartAmounts,
  monthlyTrend,
  quincenaSavings,
} from "@/lib/domain/dashboard";
import { contributedInPeriod } from "@/lib/domain/goals";
import {
  localDateOf,
  periodContaining,
  periodToUtcRange,
  shiftPeriod,
  todayLocal,
  type Period,
  type PeriodType,
} from "@/lib/domain/period";
import { parsePeriodType, periodsBack, resolvePeriod } from "@/lib/domain/period-query";
import { committedCents, upcomingItems } from "@/lib/domain/scheduled";
import { freeRows, totals, type TxRow } from "@/lib/domain/transactions";
import { HeaderActions } from "./HeaderActions";
import { InicioBoard } from "./InicioBoard";
import { InicioHero } from "./InicioHero";
import { buildSummaryKpis } from "./SummaryWindow";

const MAX_PERIODS_BACK = 12;
const TREND_MONTHS = 6;

function first(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

function href(type: PeriodType, period?: string): string {
  const p = new URLSearchParams({ type });
  if (period) p.set("period", period);
  return `/?${p.toString()}`;
}

const inPeriod = (rows: TxRow[], p: Period) =>
  rows.filter((r) => {
    const d = localDateOf(r.occurredAt);
    return d >= p.start && d <= p.end;
  });

async function Dashboard({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const params = await searchParams;
  const [profile, hidden, layout] = await Promise.all([
    getProfile(),
    isPrivate(),
    getLayout("inicio"),
  ]);
  // isPrivate() ya llamó a connection(): desde aquí se puede leer la hora.
  const today = todayLocal();
  const type = parsePeriodType(
    first(params.type),
    profile.default_period === "mes" ? "mes" : "quincena",
  );
  const current = periodContaining(today, type);
  const period = resolvePeriod(first(params.period), type, today, MAX_PERIODS_BACK);
  const isCurrent = period.start === current.start;

  // Una sola consulta: del día 1 del mes 5 meses antes del mes del periodo, al fin del periodo.
  const endMonth = periodContaining(period.start, "mes");
  const firstMonth = shiftPeriod(endMonth, -(TREND_MONTHS - 1));
  const [
    rows,
    habitsView,
    budgets,
    categories,
    contributions,
    voucherCategoryIds,
    valesMonth,
    scheduled,
  ] = await Promise.all([
    listTransactionRows({
      from: periodToUtcRange(firstMonth).from,
      to: periodToUtcRange(period).to,
    }),
    // hábitos_hoy siempre es el de hoy, aunque se vea un periodo cerrado.
    getHabitsView(today),
    listBudgets(),
    // Con archivados: budgetLines los salta, pero sus presupuestos se conservan.
    listCategories({ includeArchived: true }),
    listContributions({ from: period.start, to: period.end }),
    listVoucherCategoryIds(),
    // vales.dat siempre muestra el mes de vales en curso, no el periodo elegido.
    getValesMonth(today),
    listScheduled(),
  ]);

  // Vales no es dinero libre: fuera de totales, gráficas y ahorro. periodBudget recibe todas y separa libres y vales.
  const free = freeRows(rows);
  const periodRows = inPeriod(rows, period);
  const periodFree = inPeriod(free, period);
  const periodTotals = totals(periodFree);
  const previousTotals = totals(inPeriod(free, shiftPeriod(period, -1)));
  const lastQuincena = periodContaining(period.end < today ? period.end : today, "quincena");
  const breakdown = categoryBreakdown(periodFree);
  const trend = monthlyTrend(free, endMonth, TREND_MONTHS);
  const charts = {
    ...(hidden ? maskChartAmounts({ breakdown, trend }) : { breakdown, trend }),
    savings: quincenaSavings(free, lastQuincena),
    hidden,
    isCurrent,
  };
  const kpis = buildSummaryKpis({
    current: periodTotals,
    previous: previousTotals,
    type,
    hidden,
    // Aportes de todas las metas, también archivadas: el dinero sí se apartó en el periodo.
    contributedCents: contributedInPeriod(contributions, period),
  });

  // Presupuesto del periodo: la suma de los rubros, o el del perfil si no hay rubros con límite.
  // presupuestos.txt sigue al periodo elegido; un periodo cerrado usa los límites de hoy.
  const { lines, valesLines, budget } = periodBudget({
    rows: periodRows,
    budgets,
    categories,
    profileQuincenaCents: profile.period_budget_cents,
    type,
    voucherCategoryIds,
  });
  // Libres primero y luego los rubros de vales (con etiqueta VALES).
  const budgetCells = budgetCellsView([...lines, ...valesLines]);
  // vales.dat solo con cuenta Vales activa (null = no hay).
  const vales =
    valesMonth === null
      ? null
      : valesView({
          monthlyCents: valesMonth.monthlyCents,
          spentCents: valesMonth.spentCents,
          nextRenewal: valesMonth.nextRenewal,
          budgets,
          spentByCategory: valesMonth.spentByCategory,
          categories: categories
            .filter((c) => c.kind === "expense" && !c.archived && voucherCategoryIds.has(c.id))
            .map((c) => ({ id: c.id, name: c.name, colorIndex: c.color_index })),
          hidden,
        });
  // Por pagar y lo comprometido solo aplican al periodo en curso: uno cerrado es solo lectura.
  const porPagar =
    scheduled.payments.length === 0
      ? null
      : {
          items: isCurrent
            ? porPagarRows(
                upcomingItems({
                  payments: scheduled.payments,
                  occurrences: scheduled.occurrences,
                  today,
                }),
                today,
                hidden,
              )
            : [],
        };
  const committed = isCurrent
    ? committedCents({
        payments: scheduled.payments,
        occurrences: scheduled.occurrences,
        period,
        today,
      })
    : 0;
  const daysLeft = daysRemaining(period, today);
  const periodParam = (p: Period) => (p.start === current.start ? undefined : p.start);

  return (
    <>
      <div className="relative flex flex-col gap-1.5 px-1 pb-3.5">
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <Segmented
            name="Periodo"
            value={type}
            options={[
              { value: "quincena", label: "Quincena" },
              { value: "mes", label: "Mes" },
            ]}
            hrefs={{ quincena: href("quincena"), mes: href("mes") }}
          />
          <PeriodNav
            period={period}
            minStart={shiftPeriod(current, -MAX_PERIODS_BACK).start}
            maxStart={current.start}
            hrefFor={(p) => href(type, periodParam(p))}
          />
        </div>

        {!isCurrent && (
          <div className="mt-2 flex items-center gap-2 border-2 border-(--line) bg-(--surface) py-1.5 pr-1.5 pl-2.5 text-xs">
            <p className="grow font-mono font-bold">PERIODO CERRADO · SOLO LECTURA</p>
            <Link
              href={href(type)}
              className="flex h-11 shrink-0 items-center border-2 border-(--line) bg-(--accent) px-2.5 font-mono text-[11px] font-bold text-(--on-accent)"
            >
              VOLVER A HOY
            </Link>
          </div>
        )}

        {isCurrent ? (
          <InicioHero
            kind="current"
            availableCents={
              budget.cents === null
                ? null
                : availableTodayCents({
                    budgetCents: budget.cents,
                    spentCents: periodTotals.expenseCents,
                    committedCents: committed,
                    daysLeft,
                  })
            }
            daysLeft={daysLeft}
            hidden={hidden}
          />
        ) : (
          <InicioHero
            kind="closed"
            resultCents={periodTotals.incomeCents - periodTotals.expenseCents}
            periodsBack={periodsBack(period, current)}
            type={type}
            hidden={hidden}
          />
        )}
      </div>

      <div className="relative">
        {/* relative: queda por encima del pato de fondo (absolute, antes en el DOM). */}
        <InicioBoard
          initial={layout}
          charts={charts}
          kpis={kpis}
          habits={{ items: habitsView.checklist, today, heat: habitsView.heat }}
          budgets={budgetCells}
          vales={vales}
          porPagar={porPagar}
        />
      </div>
    </>
  );
}

export default function InicioPage(props: PageProps<"/">) {
  return (
    // overflow-x-clip: el pato de fondo sale por la derecha (right: -28px) sin provocar scroll.
    // -mx-4/px-4: el contenedor llega a los bordes del main, como el marco del mockup.
    <div className="relative -mx-4 flex flex-col overflow-x-clip px-4">
      <div
        aria-hidden="true"
        data-testid="inicio-duck"
        className="pointer-events-none absolute top-24 -right-7 opacity-16"
      >
        <DuckMark cell={13} />
      </div>

      <header className="relative flex items-center justify-between gap-3 px-1">
        <h1 className="font-mono text-[13px] font-bold tracking-[2px]">DUCKFI</h1>
        <div className="flex shrink-0 items-center gap-2">
          <IconButton label="Ajustes" shape="round" href="/ajustes">
            <GearIcon />
          </IconButton>
          <HeaderActions />
        </div>
      </header>

      <Suspense fallback={<p className="relative mt-3 px-1 text-sm text-(--muted)">Cargando…</p>}>
        <Dashboard searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}
