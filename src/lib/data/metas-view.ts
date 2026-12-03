import type { BudgetCellsRow } from "@/components/budgets/BudgetCellsWindow";
import type { BudgetsWindowRow } from "@/components/budgets/BudgetsWindow";
import type { BudgetStackSegment } from "@/components/budgets/BudgetStackBar";
import type { GoalScenario, GoalsWindowGoal, SimulatorExtra } from "@/components/goals/GoalsWindow";
import {
  budgetAlert,
  budgetCells,
  budgetLabel,
  budgetLines,
  budgetStack,
  resolvePeriodBudget,
  type BudgetLine,
  type BudgetRow,
} from "@/lib/domain/budgets";
import { daysRemaining } from "@/lib/domain/dashboard";
import {
  goalChartGeometry,
  goalHistory,
  goalPct,
  goalProjection,
  goalStatusText,
  SIMULATOR_EXTRAS,
  type Contribution,
  type GoalProjection,
} from "@/lib/domain/goals";
import { formatMXN } from "@/lib/domain/money";
import {
  periodContaining,
  periodToUtcRange,
  type LocalDate,
  type Period,
  type PeriodType,
} from "@/lib/domain/period";
import type { TxRow } from "@/lib/domain/transactions";
import { listBudgets } from "./budgets";
import { getProfile, listCategories, type Category } from "./catalog";
import { listContributions, listGoals, type Goal } from "./goals";
import { listTransactionRows } from "./transactions";
import { listVoucherCategoryIds } from "./vales";

export interface PeriodBudget {
  /** Rubros libres. */
  lines: BudgetLine[];
  /** Rubros de vales, medidos solo con gasto de Vales; fuera del presupuesto libre. */
  valesLines: BudgetLine[];
  budget: { cents: number | null; source: "categories" | "profile" | "none" };
  /** Todo gasto libre del periodo, con presupuesto o no (Disponible hoy los cuenta todos); sin Vales. */
  totalExpenseCents: number;
}

/**
 * Lines per category and the period budget (category limits, or the profile's as a fallback)
 * from movements already limited to the period. Shared by /metas and Inicio, each with its own
 * read of movements.
 */
export function periodBudget(input: {
  rows: readonly TxRow[];
  budgets: readonly BudgetRow[];
  categories: readonly Category[];
  profileQuincenaCents: number | null;
  type: PeriodType;
  voucherCategoryIds: ReadonlySet<string>;
}): PeriodBudget {
  // Libres: gasto de filas sin Vales. Vales: gasto de filas Vales en rubros de vales. Un gasto
  // Vales fuera de esos rubros no ocurre (lo impide el trigger) y no cuenta en ninguno.
  const freeSpent = new Map<string, number>();
  const valesSpent = new Map<string, number>();
  let totalExpenseCents = 0;
  for (const r of input.rows) {
    if (r.kind !== "expense") continue;
    if (r.voucher) {
      valesSpent.set(r.categoryId, (valesSpent.get(r.categoryId) ?? 0) + r.amountCents);
      continue;
    }
    totalExpenseCents += r.amountCents;
    freeSpent.set(r.categoryId, (freeSpent.get(r.categoryId) ?? 0) + r.amountCents);
  }
  const expenseCategories = input.categories
    .filter((c) => c.kind === "expense")
    .map((c) => ({ id: c.id, name: c.name, colorIndex: c.color_index, archived: c.archived }));
  const lines = budgetLines({
    rows: input.budgets,
    categories: expenseCategories.filter((c) => !input.voucherCategoryIds.has(c.id)),
    spentByCategory: freeSpent,
    type: input.type,
  });
  const valesLines = budgetLines({
    rows: input.budgets,
    categories: expenseCategories.filter((c) => input.voucherCategoryIds.has(c.id)),
    spentByCategory: valesSpent,
    type: input.type,
    voucher: true,
  });
  const budget = resolvePeriodBudget({
    lines,
    profileQuincenaCents: input.profileQuincenaCents,
    type: input.type,
  });
  return { lines, valesLines, budget, totalExpenseCents };
}

/** Inicio shows this many categories in presupuestos.txt; the rest are in /metas. */
export const INICIO_BUDGET_LINES = 5;

/** presupuestos.txt of Inicio: the lines with the highest use (budgetLines sorts them). */
export function budgetCellsView(lines: readonly BudgetLine[]): {
  rows: BudgetCellsRow[];
  more: number;
} {
  return {
    rows: lines.slice(0, INICIO_BUDGET_LINES).map((l) => ({
      name: l.name,
      colorIndex: l.colorIndex,
      cells: budgetCells(l.pct),
      label: budgetLabel(l),
      alert: l.status !== "ok",
      voucher: l.voucher,
    })),
    more: Math.max(lines.length - INICIO_BUDGET_LINES, 0),
  };
}

export interface BudgetsView {
  lines: BudgetsWindowRow[];
  stack: BudgetStackSegment[];
  /** Server only: the page uses `source`; never pass `cents` to a client component. */
  budget: { cents: number | null; source: "categories" | "profile" | "none" };
  hero: {
    leftLabel: string;
    totalLabel: string;
    usedPct: number;
    negative: boolean;
    daysLeft: number;
  };
}

/**
 * presupuestos.txt and the hero of /metas for `period`: one read of the period's movements,
 * the budgets and every category (archived ones are skipped by budgetLines). Amounts leave
 * already formatted (masked when `hidden`).
 */
export async function getBudgetsView(
  period: Period,
  today: LocalDate,
  hidden: boolean,
): Promise<BudgetsView> {
  const [rows, budgets, categories, profile, voucherCategoryIds] = await Promise.all([
    listTransactionRows(periodToUtcRange(period)),
    listBudgets(),
    listCategories({ includeArchived: true }),
    getProfile(),
    listVoucherCategoryIds(),
  ]);

  const { lines, valesLines, budget, totalExpenseCents } = periodBudget({
    rows,
    budgets,
    categories,
    profileQuincenaCents: profile.period_budget_cents,
    type: period.type,
    voucherCategoryIds,
  });
  // Hero y barra solo con lo libre; los rubros de vales se listan aparte, después.
  const stack = budgetStack({ lines, totalExpenseCents, budgetCents: budget.cents ?? 0 });

  return {
    lines: [...lines, ...valesLines].map((l) => ({
      categoryId: l.categoryId,
      name: l.name,
      colorIndex: l.colorIndex,
      widthPct: Math.min(l.pct, 100),
      pctLabel: `${l.pct}%`,
      alert: budgetAlert(l, hidden),
      tone: l.status === "ok" ? "ink" : "warn",
      voucher: l.voucher,
    })),
    stack: stack.segments,
    budget,
    hero: {
      leftLabel: formatMXN(stack.remainingCents, { hidden }),
      totalLabel: formatMXN(budget.cents ?? 0, { hidden }),
      usedPct: stack.usedPct,
      negative: stack.remainingCents < 0,
      daysLeft: daysRemaining(period, today),
    },
  };
}

export interface GoalsView {
  goals: GoalsWindowGoal[];
  /** Sum saved in the active goals, formatted. */
  totalLabel: string;
  archivedCount: number;
}

const [EXTRA_0, EXTRA_500, EXTRA_1000] = SIMULATOR_EXTRAS;

const PROJECTION_ARIA: Record<GoalProjection["status"], string> = {
  "on-time": "proyección antes de la fecha meta",
  late: "proyección después de la fecha meta",
  "no-recent": "sin proyección",
  done: "sin proyección",
};

/** Ruling 2: the chart starts at the earlier of the first contribution and the creation. */
function startQuincena(goal: Goal, cs: readonly Contribution[], today: LocalDate): Period {
  let start = goal.createdOn;
  for (const c of cs) if (c.date <= today && c.date < start) start = c.date;
  return periodContaining(start, "quincena");
}

/**
 * metas.exe: active goals with their contributions and the 3 simulator scenarios each, computed
 * here so the client only receives text and chart coordinates.
 */
export async function getGoalsView(today: LocalDate, hidden: boolean): Promise<GoalsView> {
  const all = await listGoals({ includeArchived: true });
  const active = all.filter((g) => !g.archived);
  const rows = await listContributions({ goalIds: active.map((g) => g.id) });

  let totalSaved = 0;
  const goals = active.map((goal): GoalsWindowGoal => {
    const cs: Contribution[] = rows
      .filter((r) => r.goalId === goal.id)
      .map((r) => ({ date: r.date, amountCents: r.amountCents }));
    const history = goalHistory(cs, today);
    const start = startQuincena(goal, cs, today);

    const scenario = (extra: number) => {
      const projection = goalProjection({
        targetCents: goal.targetCents,
        targetDate: goal.targetDate,
        contributions: cs,
        today,
        extraPerQuincenaCents: extra,
      });
      const pct = goalPct(projection.savedCents, goal.targetCents);
      const result: GoalScenario = {
        geometry: goalChartGeometry({
          history,
          projection,
          targetCents: goal.targetCents,
          targetDate: goal.targetDate,
          startQuincena: start,
          today,
        }),
        tone: projection.status === "late" ? "warn" : "up",
        text: goalStatusText(projection, goal.targetDate, extra),
        ariaLabel: `${goal.name}: ${pct}% ahorrado; ${PROJECTION_ARIA[projection.status]}`,
      };
      return { projection, pct, result };
    };

    const base = scenario(EXTRA_0);
    totalSaved += base.projection.savedCents;
    const scenarios: Record<SimulatorExtra, GoalScenario> = {
      "0": base.result,
      "50000": scenario(EXTRA_500).result,
      "100000": scenario(EXTRA_1000).result,
    };
    return { id: goal.id, name: goal.name, pctLabel: `${base.pct}%`, scenarios };
  });

  return {
    goals,
    totalLabel: formatMXN(totalSaved, { hidden }),
    archivedCount: all.length - active.length,
  };
}
