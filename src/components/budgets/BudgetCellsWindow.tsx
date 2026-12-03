import Link from "next/link";
import { catColor } from "@/components/charts/Donut";
import { Window, type WindowProps } from "@/components/ui/Window";

export interface BudgetCellsRow {
  name: string;
  colorIndex: number;
  /** Filled cells of 10 (budgetCells). */
  cells: number;
  /** "82% · cerca", "104% · excedido" or "45%" (budgetLabel). */
  label: string;
  alert: boolean;
  /** Rubro de vales: lleva la etiqueta VALES. */
  voucher: boolean;
}

export interface BudgetCellsWindowProps {
  rows: readonly BudgetCellsRow[];
  /** Categories left out of Inicio (they are all in /metas). */
  more: number;
  windowProps?: Partial<Pick<WindowProps, "minimized" | "onToggleMinimize" | "dragHandle">>;
}

const CELLS = Array.from({ length: 10 }, (_, i) => i);
const LINK =
  "inline-flex min-h-11 items-center self-start text-[13px] font-bold text-(--accent) underline underline-offset-4";

function VouchersTag() {
  return (
    <span className="ml-1.5 border border-(--line) px-1 text-[10px] font-bold text-(--muted)">
      VALES
    </span>
  );
}

/** presupuestos.txt of Inicio (DashRetro / DashOscuro): a 10-cell bar per category. */
export function BudgetCellsWindow({ rows, more, windowProps }: BudgetCellsWindowProps) {
  return (
    <Window title="presupuestos.txt" {...windowProps}>
      {/* Body padding 10px 12px (Window's body is 12px), rows 9px apart. */}
      <div className="-my-0.5 flex flex-col gap-[9px]">
        {rows.length === 0 ? (
          <>
            <p className="text-[13px] text-(--muted)">Sin presupuestos por rubro.</p>
            <Link href="/metas/presupuestos" className={LINK}>
              Definir
            </Link>
          </>
        ) : (
          <>
            {rows.map((r) => (
              <div key={r.name} className="flex flex-col gap-[5px]">
                <div className="flex items-center gap-2 text-[13px]">
                  <span
                    aria-hidden="true"
                    className="size-2.5 shrink-0 border border-(--line)"
                    style={{ background: catColor(r.colorIndex) }}
                  />
                  <span className="grow">
                    {r.name}
                    {r.voucher && <VouchersTag />}
                  </span>
                  <span className={`font-bold ${r.alert ? "text-(--warn)" : "text-(--ink)"}`}>
                    {r.label}
                  </span>
                </div>
                <div
                  role="img"
                  aria-label={`${r.name}: ${r.label}`}
                  className="grid grid-cols-10 gap-[3px]"
                >
                  {CELLS.map((i) => {
                    const filled = i < r.cells;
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
              </div>
            ))}
            {more > 0 && (
              <Link href="/metas" className={LINK}>
                y {more} más en Metas ›
              </Link>
            )}
          </>
        )}
      </div>
    </Window>
  );
}
