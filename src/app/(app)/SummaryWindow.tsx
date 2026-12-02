import { Window, type WindowProps } from "@/components/ui/Window";
import { paraMetasCents } from "@/lib/domain/budgets";
import { percentChange, savingsRate } from "@/lib/domain/dashboard";
import { formatMXN } from "@/lib/domain/money";
import type { PeriodType } from "@/lib/domain/period";

export type KpiTone = "up" | "warn" | "muted";

/** One cell of resumen.dat, already formatted on the server (hidden amounts never travel). */
export interface SummaryKpi {
  label: string;
  value: string;
  note: string;
  tone: KpiTone;
}

interface Totals {
  incomeCents: number;
  expenseCents: number;
}

const SAVINGS_GOAL = 20;

/** "▲ 4% vs. anterior"; a rise is good for income (up) and bad for expenses (warn). */
function changeNote(current: number, previous: number, riseIsGood: boolean) {
  const change = percentChange(current, previous);
  if (change === null) return { note: "Sin datos del anterior", tone: "muted" as const };
  if (change === 0) return { note: "Sin cambio vs. anterior", tone: "muted" as const };
  const rise = change > 0;
  return {
    note: `${rise ? "▲" : "▼"} ${Math.abs(change)}% vs. anterior`,
    tone: rise === riseIsGood ? ("up" as const) : ("warn" as const),
  };
}

export function buildSummaryKpis(input: {
  current: Totals;
  previous: Totals;
  type: PeriodType;
  hidden: boolean;
  /** Aportes a metas del periodo (también de metas archivadas). */
  contributedCents: number;
}): SummaryKpi[] {
  const { current, previous, type, hidden, contributedCents } = input;
  const forGoals = paraMetasCents(current.incomeCents, current.expenseCents, contributedCents);
  const rate = savingsRate(current.incomeCents, current.expenseCents);
  return [
    {
      label: "Ingresos",
      value: formatMXN(current.incomeCents, { hidden }),
      ...changeNote(current.incomeCents, previous.incomeCents, true),
    },
    {
      label: "Gastos",
      value: formatMXN(current.expenseCents, { hidden }),
      ...changeNote(current.expenseCents, previous.expenseCents, false),
    },
    {
      label: "Tasa de ahorro",
      value: rate === null ? "—" : `${rate}%`,
      note: `Meta ${SAVINGS_GOAL}%`,
      tone: "muted",
    },
    {
      label: "Para metas",
      value: formatMXN(forGoals, { hidden }),
      note: type === "mes" ? "Libre este mes" : "Libre esta quincena",
      tone: forGoals >= 0 ? "up" : "warn",
    },
  ];
}

const TONE: Record<KpiTone, string> = {
  up: "text-(--up)",
  warn: "text-(--warn)",
  muted: "text-(--muted)",
};

export interface SummaryWindowProps {
  kpis: SummaryKpi[];
  windowProps?: Partial<Pick<WindowProps, "minimized" | "onToggleMinimize" | "dragHandle">>;
}

/** resumen.dat (mockup DashRetro): 2×2 grid with 2px borders. */
export function SummaryWindow({ kpis, windowProps }: SummaryWindowProps) {
  return (
    <Window title="resumen.dat" {...windowProps}>
      <dl className="-m-3 grid grid-cols-2">
        {kpis.map((k, i) => (
          <div
            key={k.label}
            className={`flex min-w-0 flex-col gap-0.5 px-2.5 py-2 ${
              i % 2 === 0 ? "border-r-2 border-(--line)" : ""
            } ${i < 2 ? "border-b-2 border-(--line)" : ""}`}
          >
            <dt className="text-xs text-(--muted)">{k.label}</dt>
            <dd className="font-pixel text-[21px] leading-[1.1]">{k.value}</dd>
            <dd className={`text-xs font-semibold ${TONE[k.tone]}`}>{k.note}</dd>
          </div>
        ))}
      </dl>
    </Window>
  );
}
