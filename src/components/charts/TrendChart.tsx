import { percentChange } from "@/lib/domain/dashboard";
import { formatCompactMXN } from "@/lib/domain/money";

export interface TrendPoint {
  label: string;
  incomeCents: number;
  expenseCents: number;
}

const W = 320;
const H = 120;
const PAD = 10;

type Tone = "up" | "expense" | "flat";

function trendNote(trend: TrendPoint[], hidden: boolean): { text: string; tone: Tone } | null {
  const last = trend[trend.length - 1];
  if (!last) return null;
  if (hidden) {
    const prev = trend[trend.length - 2];
    const change = prev ? percentChange(last.expenseCents, prev.expenseCents) : null;
    if (change === null) return null;
    if (change === 0) return { text: "gastos sin cambio", tone: "flat" };
    return {
      text: `gastos ${change < 0 ? "▼" : "▲"} ${Math.abs(change)}%`,
      tone: change < 0 ? "up" : "expense",
    };
  }
  const net = last.incomeCents - last.expenseCents;
  const sign = net >= 0 ? "+" : "";
  return {
    text: `${last.label.toLowerCase()}: ${sign}${formatCompactMXN(net)}`,
    tone: net >= 0 ? "up" : "expense",
  };
}

export function TrendChart({ trend, hidden }: { trend: TrendPoint[]; hidden: boolean }) {
  const max = Math.max(1, ...trend.flatMap((t) => [t.incomeCents, t.expenseCents]));
  const x = (i: number) => (trend.length < 2 ? W / 2 : (i * W) / (trend.length - 1));
  const y = (v: number) => H - PAD - (v / max) * (H - 2 * PAD);
  const line = (pick: (t: TrendPoint) => number) =>
    trend.map((t, i) => `${x(i).toFixed(1)},${y(pick(t)).toFixed(1)}`).join(" ");

  const first = trend[0]?.label ?? "";
  const last = trend[trend.length - 1]?.label ?? "";
  const label = `Tendencia de ingresos y gastos, de ${first} a ${last}`;
  const note = trendNote(trend, hidden);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-3.5 text-xs">
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-[3px] w-3.5 bg-(--up)" />
          Ingresos
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden="true" className="h-[3px] w-3.5 bg-(--expense)" />
          Gastos
        </span>
        {note && (
          <span
            className={`ml-auto font-semibold ${
              note.tone === "up"
                ? "text-(--up)"
                : note.tone === "expense"
                  ? "text-(--expense)"
                  : "text-(--muted)"
            }`}
          >
            {note.text}
          </span>
        )}
      </div>
      <svg
        width="100%"
        height="104"
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        role="img"
        aria-label={label}
      >
        <path d={`M0 ${H - PAD}H${W}M0 80H${W}M0 40H${W}`} stroke="var(--grid)" strokeWidth="1" />
        <polyline
          points={line((t) => t.incomeCents)}
          fill="none"
          stroke="var(--up)"
          strokeWidth="3"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        <polyline
          points={line((t) => t.expenseCents)}
          fill="none"
          stroke="var(--expense)"
          strokeWidth="3"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div
        className="grid font-mono text-[11px] text-(--muted)"
        style={{ gridTemplateColumns: `repeat(${trend.length}, minmax(0, 1fr))` }}
      >
        {trend.map((t, i) => (
          <span key={`${t.label}-${i}`} className="text-center">
            {t.label}
          </span>
        ))}
      </div>
    </div>
  );
}
