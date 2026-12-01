import type { CategorySlice } from "@/lib/domain/dashboard";
import { formatCompactMXN } from "@/lib/domain/money";

export const catColor = (i: number) => `var(--cat-${((i % 6) + 6) % 6})`;

export function Donut({ breakdown, hidden }: { breakdown: CategorySlice[]; hidden: boolean }) {
  if (breakdown.length === 0) {
    return (
      <p className="py-8 text-center text-[13px] text-(--muted)">Sin gastos en este periodo</p>
    );
  }
  const total = breakdown.reduce((s, c) => s + c.cents, 0);
  const stops = breakdown.map((c, i) => {
    const from = breakdown.slice(0, i).reduce((s, x) => s + x.pct, 0);
    return `${catColor(c.colorIndex)} ${from}% ${from + c.pct}%`;
  });

  return (
    <div className="flex items-center gap-4">
      <div
        role="img"
        aria-label="Dona de gastos por rubro"
        style={{ background: `conic-gradient(${stops.join(", ")})` }}
        className="flex size-28 shrink-0 items-center justify-center rounded-full"
      >
        <div className="flex size-16 flex-col items-center justify-center rounded-full bg-(--surface) text-[11px] text-(--muted)">
          <span>Gastado</span>
          <span className="font-[DotGothic16,monospace] text-[15px] text-(--ink)">
            {formatCompactMXN(total, { hidden })}
          </span>
        </div>
      </div>
      <ul className="flex grow flex-col gap-1.5">
        {breakdown.map((c) => (
          <li key={`${c.colorIndex}-${c.name}`} className="flex items-center gap-2 text-[13px]">
            <span
              aria-hidden="true"
              style={{ background: catColor(c.colorIndex) }}
              className="size-2.5 shrink-0 border border-(--line)"
            />
            <span className="grow">{c.name}</span>
            <span className="font-mono text-xs">{c.pct}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
