import Link from "next/link";
import { catColor } from "@/components/charts/Donut";
import { Window } from "@/components/ui/Window";

export interface BudgetsWindowRow {
  categoryId: string;
  name: string;
  colorIndex: number;
  /** min(pct, 100), already computed. */
  widthPct: number;
  pctLabel: string;
  /** "Excedido por $X" / "Quedan $X", formatted (and masked) on the server; null under 80%. */
  alert: string | null;
  tone: "warn" | "ink";
  /** Rubro de vales: lleva la etiqueta VALES. */
  voucher: boolean;
}

// The bar is --bar-primary (the accent), so the ring takes the bar's ink, inset like Window's.
const EDIT_LINK =
  "-mx-1 flex h-8 items-center px-1 focus-visible:outline-3 focus-visible:-outline-offset-4 focus-visible:outline-(--bar-primary-ink)";

/** presupuestos.txt of /metas (MetasRetro): one row per category, highest % first. */
export function BudgetsWindow({ rows }: { rows: readonly BudgetsWindowRow[] }) {
  return (
    <Window
      title="presupuestos.txt"
      collapsible={false}
      aside={
        // 32px tall like the bar: accepted exception to the 44px rule (global constraints).
        <Link href="/metas/presupuestos" aria-label="Editar presupuestos" className={EDIT_LINK}>
          editar ›
        </Link>
      }
    >
      {rows.length === 0 ? (
        <div className="flex flex-col items-start gap-1">
          <p className="text-sm text-(--muted)">Aún no tienes presupuestos por rubro.</p>
          <Link
            href="/metas/presupuestos"
            className="inline-flex min-h-11 items-center text-sm font-bold text-(--accent) underline underline-offset-4"
          >
            Definir presupuestos
          </Link>
        </div>
      ) : (
        // Body padding 4px 12px 8px (Window's body is 12px).
        <ul className="-mt-2 -mb-1">
          {rows.map((r) => {
            const warn = r.tone === "warn";
            return (
              <li
                key={r.categoryId}
                className="grid min-h-10 grid-cols-[12px_minmax(0,1fr)_96px_52px] items-center gap-2.5"
              >
                <span
                  aria-hidden="true"
                  className="size-2.5"
                  style={{ background: catColor(r.colorIndex) }}
                />
                <span className="flex min-w-0 flex-col">
                  <span className="text-sm">
                    {r.name}
                    {r.voucher && (
                      <span className="ml-1.5 border border-(--line) px-1 text-[10px] font-bold text-(--muted)">
                        VALES
                      </span>
                    )}
                  </span>
                  {r.alert !== null && (
                    <span className="text-[11px] font-bold text-(--warn)">{r.alert}</span>
                  )}
                </span>
                <span aria-hidden="true" className="h-1.5 bg-(--grid)">
                  <span
                    data-testid={`budget-fill-${r.categoryId}`}
                    className="block h-1.5"
                    style={{
                      width: `${r.widthPct}%`,
                      background: warn ? "var(--warn)" : catColor(r.colorIndex),
                    }}
                  />
                </span>
                <span
                  className={`text-right font-mono text-[13px] font-bold ${warn ? "text-(--warn)" : "text-(--ink)"}`}
                >
                  {r.pctLabel}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Window>
  );
}
