"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { WELCOME_STEPS, WELCOME_STEP_COUNT } from "@/lib/domain/welcome";
import { advanceOnboarding, finishOnboarding } from "./actions";
import { StepFrame } from "./StepFrame";
import { WelcomeContext, type WelcomeContextValue } from "./useWelcome";

const GENERIC_ERROR = "No se pudo guardar. Intenta de nuevo.";

/**
 * Asistente de pantalla completa (sin nav). El paso vive en el cliente; la persistencia es la de
 * `advanceOnboarding` (la página reanuda con `initialStep`). `views` trae una vista por paso.
 */
export function WelcomeWizard({
  initialStep,
  views,
  skipLabels = {},
}: {
  initialStep: number;
  views: ReactNode[];
  /** Texto de SALTAR por paso (p. ej. `{ 6: "TERMINAR" }`); por defecto «SALTAR». */
  skipLabels?: Record<number, string>;
}) {
  const router = useRouter();
  const last = WELCOME_STEP_COUNT - 1;
  const [step, setStep] = useState(() => Math.min(Math.max(Math.trunc(initialStep) || 0, 0), last));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // El ref bloquea el doble toque antes de que React pinte `pending`.
  const busy = useRef(false);
  const isLast = step === last;

  const advance = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setPending(true);
    setError(null);
    let finished = false;
    try {
      if (isLast) {
        // En éxito `finishOnboarding` redirige a Inicio (no regresa); solo vuelve con error.
        const result = await finishOnboarding();
        if (result && !result.ok) setError(result.error);
        else finished = true;
        return;
      }
      const result = await advanceOnboarding(step + 1);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      // Refresca para que los pasos siguientes vean lo recién creado (cuentas, rubros…).
      router.refresh();
      setStep(step + 1);
    } catch {
      setError(GENERIC_ERROR);
    } finally {
      // Al terminar se queda deshabilitado mientras navega a Inicio.
      if (!finished) {
        busy.current = false;
        setPending(false);
      }
    }
  }, [isLast, router, step]);

  const value = useMemo<WelcomeContextValue>(
    () => ({ step, isLast, pending, error, next: advance, skip: advance }),
    [step, isLast, pending, error, advance],
  );

  const title = WELCOME_STEPS[step]?.title ?? "";
  return (
    <WelcomeContext.Provider value={value}>
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-3 px-4 pt-[calc(env(safe-area-inset-top)+2.25rem)] pb-[calc(max(env(safe-area-inset-bottom),34px)+0.5rem)]">
        <StepFrame stepIndex={step} title={title} onSkipLabel={skipLabels[step]}>
          {/* key: cada paso empieza con su estado limpio. */}
          <div key={step}>{views[step]}</div>
        </StepFrame>
      </main>
    </WelcomeContext.Provider>
  );
}
