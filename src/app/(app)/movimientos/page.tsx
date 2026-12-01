import Link from "next/link";
import { Suspense } from "react";
import { DayWindow } from "@/components/transactions/DayWindow";
import { PeriodNav } from "@/components/ui/PeriodNav";
import { Segmented } from "@/components/ui/Segmented";
import { getProfile } from "@/lib/data/catalog";
import { isPrivate } from "@/lib/data/prefs";
import { listTransactionRows } from "@/lib/data/transactions";
import { formatMXN } from "@/lib/domain/money";
import {
  isPeriodClosed,
  periodContaining,
  periodToUtcRange,
  shiftPeriod,
  todayLocal,
  type Period,
  type PeriodType,
} from "@/lib/domain/period";
import {
  filterTransactions,
  groupByLocalDay,
  totals,
  TX_FILTERS,
  type TxFilter,
} from "@/lib/domain/transactions";
import { HeaderActions } from "../HeaderActions";
import { ScreenHeader } from "../ScreenHeader";

const MAX_PERIODS_BACK = 12;
const FILTER_LABELS: Record<TxFilter, string> = {
  todos: "Todos",
  gastos: "Gastos",
  ingresos: "Ingresos",
  iphone: "iPhone",
};

function first(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v) ?? "";
}

function parseType(v: string, fallback: PeriodType): PeriodType {
  return v === "quincena" || v === "mes" ? v : fallback;
}

/** The `period` param must be a real period start within the last 12; else the current one. */
function resolvePeriod(param: string, type: PeriodType, today: string): Period {
  const current = periodContaining(today, type);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(param)) return current;
  const candidate = periodContaining(param, type);
  const oldest = shiftPeriod(current, -MAX_PERIODS_BACK);
  const valid =
    candidate.start === param &&
    candidate.start >= oldest.start &&
    candidate.start <= current.start;
  return valid ? candidate : current;
}

interface Query {
  type: PeriodType;
  period?: string;
  filter: TxFilter;
  q: string;
}

function href(q: Query): string {
  const p = new URLSearchParams({ type: q.type });
  if (q.period) p.set("period", q.period);
  if (q.filter !== "todos") p.set("filter", q.filter);
  if (q.q) p.set("q", q.q);
  return `/movimientos?${p.toString()}`;
}

function Total({ label, value, tone }: { label: string; value: string; tone: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-[11px] text-(--muted)">{label}</dt>
      <dd className={`font-pixel text-[27px] leading-[1.1] ${tone}`}>{value}</dd>
    </div>
  );
}

async function Content({
  searchParams,
}: {
  searchParams: PageProps<"/movimientos">["searchParams"];
}) {
  const params = await searchParams;
  const [profile, hidden] = await Promise.all([getProfile(), isPrivate()]);
  const type = parseType(first(params.type), profile.default_period === "mes" ? "mes" : "quincena");
  const today = todayLocal();
  const current = periodContaining(today, type);
  const period = resolvePeriod(first(params.period), type, today);
  const filterParam = first(params.filter);
  const filter = TX_FILTERS.find((f) => f === filterParam) ?? "todos";
  const q = first(params.q).trim().slice(0, 100);

  const all = await listTransactionRows(periodToUtcRange(period));
  const rows = filterTransactions(all, filter, q);
  const days = groupByLocalDay(rows);
  const sum = totals(rows);
  const periodParam = (p: Period) => (p.start === current.start ? undefined : p.start);
  const base = { type, period: periodParam(period), filter, q };

  return (
    <>
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <Segmented
            name="Periodo"
            value={type}
            options={[
              { value: "quincena", label: "Quincena" },
              { value: "mes", label: "Mes" },
            ]}
            hrefs={{
              quincena: href({ type: "quincena", filter, q }),
              mes: href({ type: "mes", filter, q }),
            }}
          />
          <PeriodNav
            period={period}
            minStart={shiftPeriod(current, -MAX_PERIODS_BACK).start}
            maxStart={current.start}
            hrefFor={(p) => href({ ...base, period: periodParam(p) })}
          />
        </div>

        <form method="get" action="/movimientos" role="search">
          <input type="hidden" name="type" value={type} />
          {base.period && <input type="hidden" name="period" value={base.period} />}
          {filter !== "todos" && <input type="hidden" name="filter" value={filter} />}
          <input
            type="search"
            name="q"
            defaultValue={q}
            aria-label="Buscar movimientos"
            placeholder="Buscar nota o rubro"
            className="h-11 w-full border-2 border-(--line) bg-(--surface) px-3 text-base text-(--ink) placeholder:text-(--muted)"
          />
        </form>

        <nav aria-label="Filtro" className="flex gap-2 overflow-x-auto">
          {TX_FILTERS.map((f) => (
            <Link
              key={f}
              href={href({ ...base, filter: f })}
              aria-current={f === filter ? "true" : undefined}
              className={`flex min-h-11 items-center border-2 border-(--line) px-3 text-xs font-semibold whitespace-nowrap ${
                f === filter ? "bg-(--tab-on) text-(--tab-on-ink)" : "bg-(--surface) text-(--ink)"
              }`}
            >
              {FILTER_LABELS[f]}
            </Link>
          ))}
        </nav>

        <dl className="grid grid-cols-3 gap-3 px-0.5">
          <Total
            label="Ingresos"
            value={formatMXN(sum.incomeCents, { hidden })}
            tone="text-(--up)"
          />
          <Total
            label="Gastos"
            value={formatMXN(-sum.expenseCents, { hidden })}
            tone="text-(--expense)"
          />
          <Total
            label="Neto"
            value={formatMXN(sum.incomeCents - sum.expenseCents, { hidden })}
            tone="text-(--accent)"
          />
        </dl>
      </div>

      {isPeriodClosed(period, today) && (
        <p className="border-2 border-(--line) bg-(--surface) px-3 py-1.5 font-mono text-[11px] font-bold">
          PERIODO CERRADO
        </p>
      )}

      {days.length === 0 ? (
        <p className="text-sm text-(--muted)">Sin movimientos en este periodo.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {days.map((d) => (
            <DayWindow key={d.date} date={d.date} rows={d.rows} hidden={hidden} />
          ))}
        </div>
      )}
    </>
  );
}

export default function MovimientosPage(props: PageProps<"/movimientos">) {
  return (
    <>
      <ScreenHeader title="Movimientos" actions={<HeaderActions />} />
      <Suspense fallback={<p className="text-sm text-(--muted)">Cargando…</p>}>
        <Content searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
