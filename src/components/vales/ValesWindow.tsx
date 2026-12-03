import { catColor } from "@/components/charts/Donut";
import { Window, type WindowProps } from "@/components/ui/Window";

export interface ValesWindowRow {
  categoryId: string;
  name: string;
  colorIndex: number;
  /** Gastado con Vales en el periodo, ya formateado. */
  spentLabel: string;
  /** null si el rubro no tiene presupuesto. */
  limitLabel: string | null;
  /** Celdas llenas de 10; null sin presupuesto. */
  cells: number | null;
  alert: boolean;
}

export interface ValesWindowProps {
  balanceLabel: string;
  rows: readonly ValesWindowRow[];
  windowProps?: Partial<Pick<WindowProps, "minimized" | "onToggleMinimize" | "dragHandle">>;
}

const CELLS = Array.from({ length: 10 }, (_, i) => i);

/** vales.dat de Inicio: saldo de Vales y, por rubro de vales, lo gastado (con barra si hay límite). */
export function ValesWindow({ balanceLabel, rows, windowProps }: ValesWindowProps) {
  return (
    <Window title="vales.dat" {...windowProps}>
      <div className="-my-0.5 flex flex-col gap-[9px]">
        <div className="flex items-center justify-between gap-2 text-[13px]">
          <span className="text-(--muted)">Saldo de vales</span>
          <span className="font-bold">{balanceLabel}</span>
        </div>
        {rows.map((r) => {
          const text = r.limitLabel ? `${r.spentLabel} de ${r.limitLabel}` : r.spentLabel;
          return (
            <div key={r.categoryId} className="flex flex-col gap-[5px]">
              <div className="flex items-center gap-2 text-[13px]">
                <span
                  aria-hidden="true"
                  className="size-2.5 shrink-0 border border-(--line)"
                  style={{ background: catColor(r.colorIndex) }}
                />
                <span className="grow">{r.name}</span>
                <span className={`font-bold ${r.alert ? "text-(--warn)" : "text-(--ink)"}`}>
                  {text}
                </span>
              </div>
              {r.cells !== null && (
                <div
                  role="img"
                  aria-label={`${r.name}: ${text}`}
                  className="grid grid-cols-10 gap-[3px]"
                >
                  {CELLS.map((i) => {
                    const filled = i < r.cells!;
                    return (
                      <span
                        key={i}
                        data-filled={filled}
                        className={`h-[9px] border border-(--line) ${filled ? "" : "bg-(--empty)"}`}
                        style={filled ? { background: catColor(r.colorIndex) } : undefined}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </Window>
  );
}
