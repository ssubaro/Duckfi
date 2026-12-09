"use client";

import { StepButton } from "../fields";
import { useWelcome } from "../useWelcome";

/**
 * El paso ya guardó lo suyo pero no avanzó (falló la red o se recargó a mitad). Solo ofrece
 * CONTINUAR: volver a guardar duplicaría el sueldo o la cuenta Vales.
 */
export function SavedStep({ message }: { message: string }) {
  const { next, pending } = useWelcome();
  return (
    <div className="flex flex-col gap-3">
      <p className="text-base font-semibold">{message}</p>
      <StepButton disabled={pending} onClick={() => void next()}>
        CONTINUAR
      </StepButton>
    </div>
  );
}
