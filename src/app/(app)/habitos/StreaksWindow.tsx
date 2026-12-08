import { Window } from "@/components/ui/Window";
import { formatDelta } from "@/lib/domain/habits";

/**
 * Window "rachas.dat" (HabitosRetro): three cells with the longest current streak, the record
 * and the consistency points against last month. Each habit's own streak is in its checklist row.
 */
export function StreaksWindow({
  current,
  best,
  delta,
}: {
  current: number;
  best: number;
  delta: number | null;
}) {
  const stats = [
    { value: String(current), label: "Racha actual" },
    { value: String(best), label: "Récord" },
    { value: formatDelta(delta), label: "vs. mes ant." },
  ];
  return (
    <Window title="rachas.dat" collapsible={false}>
      <dl className="-m-3 grid grid-cols-3">
        {stats.map((s) => (
          <div
            key={s.label}
            className="flex flex-col-reverse justify-end gap-0.5 border-r-2 border-(--line) p-2.5 last:border-r-0"
          >
            <dt className="text-[11px] text-(--muted)">{s.label}</dt>
            <dd className="font-pixel text-[26px] leading-[1.1]">{s.value}</dd>
          </div>
        ))}
      </dl>
    </Window>
  );
}
