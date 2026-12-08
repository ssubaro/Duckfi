import { Heatmap, type HeatmapProps } from "@/components/ui/Heatmap";
import { Window } from "@/components/ui/Window";
import type { LocalDate } from "@/lib/domain/period";

/** Window "constancia.exe" (HabitosRetro): the 12-week heatmap with the % on the bar. */
export function ConsistencyWindow({ cells, pct, today }: HeatmapProps & { today: LocalDate }) {
  return (
    <Window
      title="constancia.exe"
      variant="secondary"
      collapsible={false}
      aside={pct === null ? "—" : `${pct}%`}
    >
      <Heatmap cells={cells} pct={pct} today={today} variant="full" />
    </Window>
  );
}
