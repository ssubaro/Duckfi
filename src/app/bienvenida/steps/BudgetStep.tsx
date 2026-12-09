"use client";

import { useRef, useState } from "react";
import { FormError } from "../../(app)/ajustes/catalog-ui";
import { updatePeriodBudget } from "../../(app)/ajustes/actions";
import { formatMXN, parseAmountToCents } from "@/lib/domain/money";
import { AmountField, StepButton } from "../fields";
import { useWelcome } from "../useWelcome";

const GENERIC_ERROR = "No se pudo guardar. Intenta de nuevo.";

/** 900000 → "9000"; 670050 → "6700.50" (sin símbolo ni separadores de miles). */
function centsToInput(cents: number | null): string {
  if (cents === null) return "";
  const rest = cents % 100;
  return `${Math.floor(cents / 100)}${rest === 0 ? "" : `.${String(rest).padStart(2, "0")}`}`;
}

/** Paso 6 (último): presupuesto por quincena. Vacío = sin presupuesto. */
export function BudgetStep({
  suggestedCents,
  fixedPerPeriodCents,
}: {
  suggestedCents: number | null;
  fixedPerPeriodCents: number;
}) {
  const { next, pending: wizardPending } = useWelcome();
  const [value, setValue] = useState(centsToInput(suggestedCents));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);

  const typedCents = parseAmountToCents(value);
  const overFixed = typedCents !== null && fixedPerPeriodCents > typedCents;

  async function finish() {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setError(null);
    try {
      if (value.trim() !== "") {
        const result = await updatePeriodBudget({ amount: value });
        if (!result.ok) {
          setError(result.error);
          return;
        }
      }
      await next();
    } catch {
      setError(GENERIC_ERROR);
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <AmountField
        label="Presupuesto por quincena"
        value={value}
        onChange={setValue}
        placeholder="9,000"
        disabled={saving || wizardPending}
        hint="Es todo lo que puedes gastar cada quincena; tus pagos fijos se descuentan solos"
      />
      {suggestedCents === null && (
        <p className="text-sm text-(--muted)">Sin sueldo registrado no podemos sugerir un monto</p>
      )}
      {fixedPerPeriodCents > 0 && (
        <p className="text-sm font-semibold">
          {`De esto, ${formatMXN(fixedPerPeriodCents)} ya van a tus pagos fijos`}
        </p>
      )}
      {overFixed && (
        <p role="status" className="text-sm font-semibold text-(--warn)">
          Tus pagos fijos ya superan este monto
        </p>
      )}
      <FormError message={error} />
      <StepButton disabled={saving || wizardPending} onClick={() => void finish()}>
        TERMINAR
      </StepButton>
    </div>
  );
}
