import { Window } from "@/components/ui/Window";
import { habitMoneyText, type HabitMoneyResult } from "@/lib/domain/habits";
import { formatMXN } from "@/lib/domain/money";

export interface HabitMoneyRow {
  habitId: string;
  habitName: string;
  categoryLabel: string;
  result: HabitMoneyResult;
}

/** The sentence with its "N% más/menos" in <strong>: --up when it is "menos", --warn when "más". */
function Sentence({ text }: { text: string }) {
  const match = /(\d+% (más|menos))/.exec(text);
  if (!match) return <p className="text-[13px] leading-[1.4]">{text}</p>;
  const [emphasis, , dir] = match;
  return (
    <p className="text-[13px] leading-[1.4]">
      {text.slice(0, match.index)}
      <strong style={{ color: dir === "menos" ? "var(--up)" : "var(--warn)" }}>{emphasis}</strong>
      {text.slice(match.index + emphasis.length)}
    </p>
  );
}

/** One 13px label/value line and its 12px bar (width relative to the larger average). */
function AverageRow({
  label,
  value,
  widthPct,
  color,
}: {
  label: string;
  value: string;
  widthPct: number;
  color: string;
}) {
  return (
    <>
      <div className="flex justify-between gap-2 text-[13px]">
        <span className="min-w-0">{label}</span>
        <span className="shrink-0 font-bold">{value}</span>
      </div>
      <div aria-hidden="true" className="h-3 border border-(--line) bg-(--empty)">
        <div
          data-testid="habit-money-bar"
          className="h-full"
          style={{ width: `${widthPct}%`, background: color }}
        />
      </div>
    </>
  );
}

/**
 * Window "habitos_x_dinero.dat" (HabitosRetro). Amounts go through formatMXN with `hidden`
 * (resolved on the server); the bars and the % are not amounts and show in private mode.
 */
export function HabitsMoneyWindow({ rows, hidden }: { rows: HabitMoneyRow[]; hidden: boolean }) {
  return (
    <Window title="habitos_x_dinero.dat" variant="secondary" collapsible={false}>
      {rows.length === 0 ? (
        <p className="text-sm text-(--muted)">
          Vincula un hábito a un rubro de gasto para comparar.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((r) => {
            const text = habitMoneyText(r.result, r.habitName, r.categoryLabel);
            const habit = `«${r.habitName}»`;
            if (r.result.status !== "ok") {
              return (
                <li
                  key={r.habitId}
                  className="flex flex-col gap-2 border-t border-(--grid) pt-3 first:border-t-0 first:pt-0"
                >
                  <span className="text-[13px] font-semibold">
                    {r.categoryLabel} · {habit}
                  </span>
                  <Sentence text={text} />
                </li>
              );
            }
            const { withAvgCents, withoutAvgCents } = r.result;
            const max = Math.max(withAvgCents, withoutAvgCents);
            const width = (cents: number) => (max === 0 ? 0 : Math.round((cents * 100) / max));
            // Equal averages: neither is the larger one, both in --up.
            const color = (cents: number, other: number) =>
              cents > other ? "var(--warn)" : "var(--up)";
            return (
              <li
                key={r.habitId}
                className="flex flex-col gap-2 border-t border-(--grid) pt-3 first:border-t-0 first:pt-0"
              >
                <AverageRow
                  label={`${r.categoryLabel} · días con ${habit}`}
                  value={`${formatMXN(withAvgCents, { hidden })}/día`}
                  widthPct={width(withAvgCents)}
                  color={color(withAvgCents, withoutAvgCents)}
                />
                <AverageRow
                  label={`${r.categoryLabel} · días sin ${habit}`}
                  value={`${formatMXN(withoutAvgCents, { hidden })}/día`}
                  widthPct={width(withoutAvgCents)}
                  color={color(withoutAvgCents, withAvgCents)}
                />
                <Sentence text={text} />
              </li>
            );
          })}
        </ul>
      )}
    </Window>
  );
}
