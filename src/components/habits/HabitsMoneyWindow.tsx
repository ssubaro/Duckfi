import { Window } from "@/components/ui/Window";
import { habitMoneyText, type HabitMoneyResult } from "@/lib/domain/habits";
import { formatMXN } from "@/lib/domain/money";

export interface HabitMoneyRow {
  habitId: string;
  habitName: string;
  categoryLabel: string;
  result: HabitMoneyResult;
}

export function HabitsMoneyWindow({ rows, hidden }: { rows: HabitMoneyRow[]; hidden: boolean }) {
  return (
    <Window title="habitos_x_dinero.dat">
      {rows.length === 0 ? (
        <p className="text-sm text-(--muted)">
          Vincula un hábito a un rubro de gasto para comparar.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((r) => (
            <li key={r.habitId} className="flex flex-col gap-1">
              <span className="text-sm font-semibold">{r.habitName}</span>
              <span className="text-sm">
                {habitMoneyText(r.result, r.habitName, r.categoryLabel)}
              </span>
              {r.result.status === "ok" && (
                <>
                  <span className="text-xs text-(--muted)">
                    Con el hábito {formatMXN(r.result.withAvgCents, { hidden })}/día
                  </span>
                  <span className="text-xs text-(--muted)">
                    Sin el hábito {formatMXN(r.result.withoutAvgCents, { hidden })}/día
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </Window>
  );
}
