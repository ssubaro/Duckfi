"use client";

import { useState } from "react";
import { FormError } from "../../(app)/ajustes/catalog-ui";
import { createAccount } from "../../(app)/ajustes/actions";
import { AmountField, DayField, StepButton } from "../fields";
import { useWelcome } from "../useWelcome";
import { SavedStep } from "./SavedStep";

const SAVE_ERROR = "No se pudo guardar. Intenta de nuevo.";
const DAY_ERROR = "El día de renovación va del 1 al 31";
const CATEGORY_ERROR = "Elige al menos un rubro para los vales";

/** Paso 2: cuenta Vales (monto mensual, día de renovación y rubros permitidos). */
export function VouchersStep({
  expenseCategories,
  defaultCategoryIds,
  alreadySaved = false,
}: {
  expenseCategories: { id: string; name: string }[];
  defaultCategoryIds: string[];
  /** Ya hay una cuenta Vales (recargó entre guardar y avanzar). */
  alreadySaved?: boolean;
}) {
  const { next, skip, pending } = useWelcome();
  const [asking, setAsking] = useState(true);
  const [amount, setAmount] = useState("");
  const [day, setDay] = useState("");
  const [selected, setSelected] = useState<string[]>(defaultCategoryIds);
  const [saved, setSaved] = useState(alreadySaved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const disabled = busy || pending;

  function toggle(id: string) {
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  async function save() {
    if (disabled) return;
    const renewalDay = day.trim();
    const n = /^\d{1,2}$/.test(renewalDay) ? Number(renewalDay) : NaN;
    if (!(n >= 1 && n <= 31)) {
      setError(DAY_ERROR);
      return;
    }
    if (selected.length === 0) {
      setError(CATEGORY_ERROR);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await createAccount({
        name: "Vales",
        type: "voucher",
        categoryIds: selected,
        monthlyAmount: amount,
        renewalDay,
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSaved(true);
      await next();
    } catch {
      setError(SAVE_ERROR);
    } finally {
      setBusy(false);
    }
  }

  if (saved) {
    return (
      <SavedStep message="Tus vales ya quedaron registrados. Los puedes cambiar después en Ajustes › Cuentas." />
    );
  }

  if (asking) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-base font-semibold">¿Recibes vales de despensa?</p>
        <p className="text-sm text-(--muted)">
          Si los tienes, Duckfi los lleva aparte y solo los deja gastar en los rubros que elijas.
        </p>
        <div className="grid grid-cols-2 gap-2">
          <StepButton disabled={disabled} onClick={() => setAsking(false)}>
            SÍ
          </StepButton>
          <StepButton variant="secondary" disabled={disabled} onClick={() => void skip()}>
            NO
          </StepButton>
        </div>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <AmountField
        label="Monto mensual"
        value={amount}
        onChange={setAmount}
        placeholder="1,500"
        disabled={disabled}
      />
      <DayField
        label="Día de renovación"
        value={day}
        onChange={setDay}
        hint="Si el mes no tiene ese día, se usa el último"
        disabled={disabled}
      />
      <fieldset className="flex flex-col gap-1">
        <legend className="text-sm font-semibold">Rubros donde se pueden gastar</legend>
        {expenseCategories.map((c) => (
          <label
            key={c.id}
            className="flex min-h-11 cursor-pointer items-center gap-3 border-2 border-(--line) bg-(--surface) px-3 text-base"
          >
            <input
              type="checkbox"
              checked={selected.includes(c.id)}
              disabled={disabled}
              onChange={() => toggle(c.id)}
              className="size-5 accent-(--accent)"
            />
            {c.name}
          </label>
        ))}
      </fieldset>
      <FormError message={error} />
      <StepButton type="submit" disabled={disabled}>
        GUARDAR VALES
      </StepButton>
      <StepButton variant="secondary" disabled={disabled} onClick={() => setAsking(true)}>
        VOLVER
      </StepButton>
    </form>
  );
}
