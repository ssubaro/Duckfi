"use client";

import { useState, useTransition, type FormEvent } from "react";
import { Window } from "@/components/ui/Window";
import { updatePeriodBudget } from "./actions";
import { ACTION_BUTTON, FIELD_INPUT, FormError, PRIMARY_BUTTON } from "./catalog-ui";

/** 600000 → "6000"; 750050 → "7500.50" (sin símbolo ni separadores de miles). */
function centsToInput(cents: number | null): string {
  if (cents === null) return "";
  const rest = cents % 100;
  return `${Math.floor(cents / 100)}${rest === 0 ? "" : `.${String(rest).padStart(2, "0")}`}`;
}

export function BudgetSetting({ budgetCents }: { budgetCents: number | null }) {
  const [value, setValue] = useState(centsToInput(budgetCents));
  const [hasBudget, setHasBudget] = useState(budgetCents !== null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(amount: string, onSaved?: () => void) {
    setError(null);
    startTransition(async () => {
      const result = await updatePeriodBudget({ amount });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setHasBudget(amount.trim() !== "");
      onSaved?.();
    });
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    submit(value);
  }

  function remove() {
    submit("", () => setValue(""));
  }

  return (
    <div id="presupuesto" className="scroll-mt-4">
      <Window title="presupuesto.cfg" variant="secondary">
        <form onSubmit={handleSubmit} className="flex flex-col gap-3" noValidate>
          <div className="flex flex-col gap-1">
            <label htmlFor="period-budget" className="text-sm font-semibold">
              Presupuesto por quincena
            </label>
            <input
              id="period-budget"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              inputMode="decimal"
              placeholder="Ej. 9,000"
              autoComplete="off"
              className={`${FIELD_INPUT} bg-(--bg)`}
            />
            <span className="text-xs text-(--muted)">
              El mes usa el doble. Se usa solo si no tienes presupuestos por rubro (Metas ›
              Presupuestos).
            </span>
          </div>
          <FormError message={error} />
          <div className="flex gap-2">
            <button type="submit" disabled={pending} className={PRIMARY_BUTTON}>
              GUARDAR
            </button>
            {hasBudget && (
              <button type="button" onClick={remove} disabled={pending} className={ACTION_BUTTON}>
                Quitar
              </button>
            )}
          </div>
        </form>
      </Window>
    </div>
  );
}
