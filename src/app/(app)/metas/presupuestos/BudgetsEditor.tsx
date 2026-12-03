"use client";

import { useId, useRef, useState, useTransition } from "react";
import { Window } from "@/components/ui/Window";
import type { ActionResult } from "@/lib/action-result";
import type { PeriodType } from "@/lib/domain/period";
import { ACTION_BUTTON, FIELD_INPUT, Swatch } from "../../ajustes/catalog-ui";
import { setBudget } from "../actions";

export interface BudgetEditorRow {
  categoryId: string;
  name: string;
  colorIndex: number;
  /** The category's own limit as typed text ("1500"); "" if none or hidden (private mode). */
  values: Record<PeriodType, string>;
  /** "Se calcula: $1,500", "Sin límite" or "Oculto en modo privado" (built on the server). */
  placeholders: Record<PeriodType, string>;
  /** Rubro de vales: lleva la etiqueta VALES. */
  voucher: boolean;
}

const TYPES: { type: PeriodType; label: string }[] = [
  { type: "quincena", label: "Quincena" },
  { type: "mes", label: "Mes" },
];

const GENERIC_ERROR = "No se guardó. Intenta de nuevo.";

function BudgetRow({ row }: { row: BudgetEditorRow }) {
  const id = useId();
  const [values, setValues] = useState(row.values);
  // Last text sent per field: blur and GUARDAR only send what changed since then. A ref, so
  // the GUARDAR click right after the blur it caused already sees the blur's save.
  const sent = useRef(row.values);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  function save(types: PeriodType[]) {
    const changed = types.filter((t) => values[t].trim() !== sent.current[t].trim());
    if (changed.length === 0) return;
    const previous = sent.current;
    sent.current = { ...sent.current };
    for (const t of changed) sent.current[t] = values[t];
    setError(null);
    startTransition(async () => {
      const results = await Promise.all(
        changed.map((t) =>
          setBudget({ categoryId: row.categoryId, periodType: t, amount: values[t] }).catch(
            (): ActionResult => ({ ok: false, error: GENERIC_ERROR }),
          ),
        ),
      );
      let firstError: string | null = null;
      results.forEach((r, i) => {
        if (r.ok) return;
        const t = changed[i];
        // Not saved: the next blur or GUARDAR sends it again.
        if (t) sent.current = { ...sent.current, [t]: previous[t] };
        firstError ??= r.error;
      });
      setError(firstError);
    });
  }

  const nameId = `${id}-name`;
  return (
    <li
      aria-labelledby={nameId}
      className="flex flex-col gap-2 border-b border-(--grid) py-3 last:border-b-0"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2">
          <Swatch index={row.colorIndex} />
          <span id={nameId} className="truncate text-sm font-semibold">
            {row.name}
          </span>
          {row.voucher && (
            <span className="shrink-0 border border-(--line) px-1 text-[10px] font-bold text-(--muted)">
              VALES
            </span>
          )}
        </span>
        <button type="button" onClick={() => save(["quincena", "mes"])} className={ACTION_BUTTON}>
          GUARDAR <span className="sr-only">{row.name}</span>
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {TYPES.map(({ type, label }) => (
          <div key={type} className="flex min-w-0 flex-col gap-1">
            <label htmlFor={`${id}-${type}`} className="text-xs font-semibold">
              {label} <span className="sr-only">de {row.name}</span>
            </label>
            <input
              id={`${id}-${type}`}
              value={values[type]}
              onChange={(e) => setValues((v) => ({ ...v, [type]: e.target.value }))}
              onBlur={() => save([type])}
              inputMode="decimal"
              autoComplete="off"
              placeholder={row.placeholders[type]}
              className={`${FIELD_INPUT} px-2 placeholder:text-[13px]`}
            />
          </div>
        ))}
      </div>
      <p aria-live="polite" className="text-sm font-semibold text-(--warn)">
        {error}
      </p>
    </li>
  );
}

/** presupuestos.cfg: one row per active expense category with its quincena and month limits. */
export function BudgetsEditor({ rows }: { rows: readonly BudgetEditorRow[] }) {
  return (
    <Window title="presupuestos.cfg" variant="secondary">
      <div className="flex flex-col gap-1">
        <p className="text-xs text-(--muted)">
          Vacío quita el límite. Si solo pones uno, el otro se calcula: mes = 2 × quincena.
        </p>
        {rows.length === 0 ? (
          <p className="text-sm text-(--muted)">Aún no tienes rubros de gasto.</p>
        ) : (
          <ul className="-mb-3">
            {rows.map((r) => (
              <BudgetRow key={r.categoryId} row={r} />
            ))}
          </ul>
        )}
      </div>
    </Window>
  );
}
