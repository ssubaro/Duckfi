"use client";

import { useRef, useState } from "react";
import { FormError } from "../../(app)/ajustes/catalog-ui";
import { updatePreferences } from "../../(app)/ajustes/actions";
import { StepButton } from "../fields";
import { useWelcome } from "../useWelcome";

const GENERIC_ERROR = "No se pudo guardar. Intenta de nuevo.";

/** Paso 5: ¿ocultar montos al abrir? Aplica desde la próxima apertura (decisión 10 del plan). */
export function PrivacyStep() {
  const { next, pending: wizardPending } = useWelcome();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // El ref bloquea el doble toque antes de que React pinte `saving`.
  const busy = useRef(false);

  async function choose(privateOnOpen: boolean) {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setError(null);
    try {
      const result = await updatePreferences({ privateOnOpen });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      await next();
    } catch {
      setError(GENERIC_ERROR);
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  const disabled = saving || wizardPending;
  return (
    <div className="flex flex-col gap-3">
      <p className="text-base font-semibold">¿Ocultar tus montos cada vez que abras la app?</p>
      <p className="text-sm text-(--muted)">
        Útil si alguien mira tu pantalla. Lo cambias cuando quieras en Ajustes.
      </p>
      <FormError message={error} />
      <div className="flex gap-2">
        <StepButton className="flex-1" disabled={disabled} onClick={() => void choose(true)}>
          SÍ
        </StepButton>
        <StepButton
          className="flex-1"
          variant="secondary"
          disabled={disabled}
          onClick={() => void choose(false)}
        >
          NO
        </StepButton>
      </div>
    </div>
  );
}
