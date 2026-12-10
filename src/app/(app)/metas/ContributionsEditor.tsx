"use client";

import { useId, useState, useTransition, type FormEvent } from "react";
import { Window } from "@/components/ui/Window";
import type { ActionResult } from "@/lib/action-result";
import type { LocalDate } from "@/lib/domain/period";
import {
  ACTION_BUTTON,
  Field,
  FIELD_INPUT,
  FormError,
  PRIMARY_BUTTON,
} from "../ajustes/catalog-ui";
import { addContribution, deleteContribution } from "./actions";

export interface ContributionItem {
  id: string;
  /** "2 dic 2026". */
  dateLabel: string;
  /** formatMXN on the server (masked in private mode). */
  amountLabel: string;
}

const GENERIC_ERROR = "No se guardó. Intenta de nuevo.";

/** aportes.dat of /metas/[id]: "Registrar aporte" (amount + date, today by default) and the list. */
export function ContributionsEditor({
  goalId,
  today,
  items,
  totalLabel,
}: {
  goalId: string;
  today: LocalDate;
  items: readonly ContributionItem[];
  totalLabel?: string;
}) {
  const id = useId();
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<ActionResult>, onSaved?: () => void) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await action();
        if (result.ok) onSaved?.();
        else setError(result.error);
      } catch {
        setError(GENERIC_ERROR);
      }
    });
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    run(
      () => addContribution({ goalId, amount, date }),
      () => setAmount(""),
    );
  }

  return (
    <Window title="aportes.dat" variant="secondary" collapsible={false} aside={totalLabel}>
      <div className="flex flex-col gap-3">
        <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Monto" htmlFor={`${id}-amount`}>
              <input
                id={`${id}-amount`}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                inputMode="decimal"
                autoComplete="off"
                placeholder="Ej. 500"
                className={FIELD_INPUT}
              />
            </Field>
            <Field label="Fecha" htmlFor={`${id}-date`}>
              <input
                id={`${id}-date`}
                type="date"
                value={date}
                max={today}
                onChange={(e) => setDate(e.target.value)}
                className={`${FIELD_INPUT} px-2`}
              />
            </Field>
          </div>
          <FormError message={error} />
          <button type="submit" disabled={pending} className={`${PRIMARY_BUTTON} self-start`}>
            Registrar aporte
          </button>
        </form>
        {items.length === 0 ? (
          <p className="text-sm text-(--muted)">Aún no hay aportes.</p>
        ) : (
          <ul className="-mb-3 border-t border-(--grid)">
            {items.map((c) => (
              <li
                key={c.id}
                className="flex min-h-11 items-center gap-3 border-b border-(--grid) py-1 last:border-b-0"
              >
                <span className="grow text-sm">{c.dateLabel}</span>
                <span className="text-sm font-semibold">{c.amountLabel}</span>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => run(() => deleteContribution(c.id))}
                  aria-label={`Borrar aporte del ${c.dateLabel}`}
                  className={ACTION_BUTTON}
                >
                  Borrar
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Window>
  );
}
