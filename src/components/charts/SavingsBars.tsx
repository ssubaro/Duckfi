export interface SavingsPoint {
  label: string;
  rate: number | null;
}

const MAX_PX = 96;
const GOAL = 20;

export const barHeightPx = (rate: number | null) =>
  rate === null ? 0 : Math.min(MAX_PX, Math.max(0, (rate / GOAL) * MAX_PX));

export function SavingsBars({
  savings,
  isCurrent,
}: {
  savings: SavingsPoint[];
  isCurrent: boolean;
}) {
  const first = savings[0];
  const last = savings[savings.length - 1];
  const lastText = last
    ? isCurrent && last.rate !== null
      ? `${last.rate}% AHORA`
      : last.label
    : "";
  const summary = savings
    .map((s) => `${s.label} ${s.rate === null ? "sin ingresos" : `${s.rate}%`}`)
    .join(", ");

  return (
    <div className="flex flex-col gap-2">
      <div className="flex justify-between text-xs">
        <span>Tasa de ahorro por quincena</span>
        <span className="text-(--muted)">Meta 20%</span>
      </div>
      <div
        role="img"
        aria-label={`Tasa de ahorro por quincena: ${summary}`}
        className="relative flex h-[104px] items-end gap-2 border-b-2 border-(--line)"
      >
        <span
          aria-hidden="true"
          className="absolute right-0 left-0 border-t-2 border-dashed border-(--muted)"
          style={{ bottom: MAX_PX }}
        />
        {savings.map((s, i) => (
          <span
            key={`${s.label}-${i}`}
            data-testid="savings-bar"
            style={{
              height: `${barHeightPx(s.rate)}px`,
              background: i === savings.length - 1 ? "var(--accent)" : "var(--grid)",
            }}
            className={`flex-1 border-(--line) ${s.rate === null ? "" : "border-2 border-b-0"}`}
          >
            {s.rate === null && <span className="sr-only">sin ingresos</span>}
          </span>
        ))}
      </div>
      <div className="flex justify-between font-mono text-[11px] text-(--muted)">
        <span>{first?.label}</span>
        <span>{lastText}</span>
      </div>
    </div>
  );
}
