import { catColor } from "@/components/charts/Donut";
import { Window, type WindowProps } from "@/components/ui/Window";

export interface ValesWindowRow {
  categoryId: string;
  name: string;
  colorIndex: number;
  /** Gastado con Vales en el mes de vales, ya formateado. */
  spentLabel: string;
  /** null si el rubro no tiene presupuesto. */
  limitLabel: string | null;
  /** Celdas llenas de 10; null sin presupuesto. */
  cells: number | null;
  alert: boolean;
}

export interface ValesWindowProps {
  /** "{restante} de {mensual}", ya formateado. */
  remainingLabel: string;
  /** warn cuando lo gastado pasa del monto mensual. */
  tone: "ink" | "warn";
  /** "Se renuevan el 28 dic". */
  renewalText: string;
  rows: readonly ValesWindowRow[];
  windowProps?: Partial<Pick<WindowProps, "minimized" | "onToggleMinimize" | "dragHandle">>;
}

const CELLS = Array.from({ length: 10 }, (_, i) => i);

/** vales.dat de Inicio: lo que queda del mes de Vales, su renovación y, por rubro de vales, lo gastado (con barra si hay límite). */
export function ValesWindow({
  remainingLabel,
  tone,
  renewalText,
  rows,
  windowProps,
}: ValesWindowProps) {
  return (
    <Window title="vales.dat" {...windowProps}>
      <div className="-my-0.5 flex flex-col gap-[9px]">
        <div className="flex items-center justify-between gap-2 text-[13px]">
          <span className="text-(--muted)">Te quedan</span>
          <span className={`font-bold ${tone === "warn" ? "text-(--warn)" : "text-(--ink)"}`}>
            {remainingLabel}
          </span>
        </div>
        <p className="-mt-1 text-xs text-(--muted)">{renewalText}</p>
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
