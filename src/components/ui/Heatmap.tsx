import { monthLabel } from "@/lib/domain/dashboard";
import type { HeatLevel } from "@/lib/domain/habits";
import type { LocalDate } from "@/lib/domain/period";

export interface HeatmapProps {
  cells: { date: LocalDate; level: HeatLevel }[];
  /** Percentage of expected habit-days done; null when there is no data. */
  pct: number | null;
}

const LEVELS = [0, 1, 2, 3] as const;

/**
 * 12-week habit heatmap: 7 rows (Mon-Sun) filled column by column.
 * - "compact" (hábitos_hoy in Inicio, DashRetro): title row with the %, 2px gap.
 * - "full" (constancia.exe, HabitosRetro): 3px gap and a footer with the month range up to
 *   `today` and the "Menos … Más" legend; the % goes in the window bar.
 */
export function Heatmap({
  cells,
  pct,
  variant = "compact",
  today,
}: HeatmapProps & { variant?: "compact" | "full"; today?: LocalDate }) {
  const pctText = pct === null ? "sin datos" : `${pct}% cumplido`;
  const grid = (label: string, gap: string) => (
    <div
      role="img"
      aria-label={label}
      className={`grid grid-flow-col grid-cols-[repeat(12,minmax(0,1fr))] grid-rows-[repeat(7,auto)] ${gap}`}
    >
      {cells.map((c) => (
        <span
          key={c.date}
          className={`aspect-square border ${c.level === null ? "border-(--grid)" : "border-(--line)"}`}
          style={{ background: c.level === null ? "transparent" : `var(--heat-${c.level})` }}
        />
      ))}
    </div>
  );

  if (variant === "full") {
    // The last column can reach into next month (the rest of this week): the range ends today.
    const first = cells[0]?.date;
    const last = today ?? cells[cells.length - 1]?.date;
    return (
      <div className="flex flex-col gap-2">
        {grid(`Mapa de calor de 12 semanas, ${pctText}`, "gap-[3px]")}
        <div className="flex items-center justify-between text-[11px] text-(--muted)">
          <span>{first && last ? `${monthLabel(first)} → ${monthLabel(last)}` : ""}</span>
          <span className="flex items-center gap-[3px]">
            <span>Menos</span>
            {LEVELS.map((l) => (
              <span
                key={l}
                aria-hidden="true"
                className="size-[11px] border border-(--line)"
                style={{ background: `var(--heat-${l})` }}
              />
            ))}
            <span>Más</span>
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex justify-between text-xs">
        <span className="font-semibold">Constancia · 12 semanas</span>
        <span className="text-(--muted)">{pct === null ? "—" : `${pct}% cumplido`}</span>
      </div>
      {grid(`Mapa de calor de hábitos de 12 semanas: ${pctText}`, "gap-0.5")}
    </div>
  );
}
