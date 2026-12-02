import { HabitChecklist, type ChecklistItem } from "@/components/habits/HabitChecklist";
import { Heatmap, type HeatmapProps } from "@/components/ui/Heatmap";
import { Window, type WindowProps } from "@/components/ui/Window";
import type { LocalDate } from "@/lib/domain/period";

export interface HabitsTodayWindowProps {
  items: ChecklistItem[];
  today: LocalDate;
  heat: HeatmapProps;
  windowProps?: Omit<WindowProps, "title" | "children">;
}

/** Window "hábitos_hoy": checklist plus the 12-week heatmap. The title uses the server count. */
export function HabitsTodayWindow({ items, today, heat, windowProps }: HabitsTodayWindowProps) {
  const done = items.filter((i) => i.doneToday).length;
  return (
    <Window variant="secondary" {...windowProps} title={`hábitos_hoy · ${done}/${items.length}`}>
      <div className="-my-2">
        <HabitChecklist items={items} today={today} />
        <div className="mt-1 border-t border-(--grid) pt-2.5 pb-3">
          <Heatmap cells={heat.cells} pct={heat.pct} />
        </div>
      </div>
    </Window>
  );
}
