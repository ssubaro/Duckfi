import { catColor } from "@/components/charts/Donut";

export interface BudgetStackSegment {
  label: string;
  /** null = "Sin presupuesto" (spending in categories without a limit), drawn in --muted. */
  colorIndex: number | null;
  widthPct: number;
}

/** Hero bar of /metas (MetasRetro): one segment per category, 14px tall. */
export function BudgetStackBar({
  segments,
  usedPct,
}: {
  segments: readonly BudgetStackSegment[];
  usedPct: number;
}) {
  return (
    <div
      role="img"
      aria-label={`Usado ${usedPct}% del presupuesto total, dividido por rubro`}
      className="flex h-3.5 overflow-hidden border-2 border-(--line) bg-(--surface)"
    >
      {segments.map((s, i) => (
        <span
          key={`${s.label}-${i}`}
          className="shrink-0"
          style={{
            width: `${s.widthPct}%`,
            background: s.colorIndex === null ? "var(--muted)" : catColor(s.colorIndex),
          }}
        />
      ))}
    </div>
  );
}
