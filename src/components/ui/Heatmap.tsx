import type { LocalDate } from "@/lib/domain/period";
import type { HeatLevel } from "@/lib/domain/habits";

export interface HeatmapProps {
  cells: { date: LocalDate; level: HeatLevel }[];
  /** Percentage of expected habit-days done; null when there is no data. */
  pct: number | null;
}

/** 12-week habit heatmap: 7 rows (Mon-Sun) filled column by column. */
export function Heatmap({ cells, pct }: HeatmapProps) {
  const label = `Mapa de calor de hábitos de 12 semanas: ${pct === null ? "sin datos" : `${pct}% cumplido`}`;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex justify-between text-xs">
        <span className="font-semibold">Constancia · 12 semanas</span>
        <span className="text-(--muted)">{pct === null ? "—" : `${pct}% cumplido`}</span>
      </div>
      <div
        role="img"
        aria-label={label}
        className="grid grid-flow-col grid-cols-[repeat(12,minmax(0,1fr))] grid-rows-[repeat(7,auto)] gap-0.5"
      >
        {cells.map((c) => (
          <span
            key={c.date}
            className={`aspect-square border ${c.level === null ? "border-(--grid)" : "border-(--line)"}`}
            style={{ background: c.level === null ? "transparent" : `var(--heat-${c.level})` }}
          />
        ))}
      </div>
    </div>
  );
}
