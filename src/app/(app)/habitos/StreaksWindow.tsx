import { Window } from "@/components/ui/Window";
import type { HabitStreakRow } from "@/lib/data/habits-view";
import { streakLabel } from "@/lib/domain/habits";

/** Window "rachas.dat": current streak and record per active habit. */
export function StreaksWindow({ rows }: { rows: HabitStreakRow[] }) {
  return (
    <Window title="rachas.dat" variant="secondary">
      {rows.length === 0 ? (
        <p className="text-sm text-(--muted)">Sin hábitos activos.</p>
      ) : (
        <ul className="-my-2">
          {rows.map((r) => (
            <li
              key={r.id}
              className="flex min-h-11 items-center gap-3 border-b border-(--grid) py-1.5 last:border-b-0"
            >
              <span className="min-w-0 grow text-sm">{r.name}</span>
              <span className="flex shrink-0 flex-col items-end text-xs text-(--muted)">
                <span>Racha {streakLabel(r.current)}</span>
                <span>Récord {streakLabel(r.best)}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Window>
  );
}
