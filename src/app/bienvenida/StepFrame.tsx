"use client";

import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import { Window } from "@/components/ui/Window";
import { FormError, ACTION_BUTTON } from "../(app)/ajustes/catalog-ui";
import { WELCOME_STEP_COUNT } from "@/lib/domain/welcome";
import { useWelcome } from "./useWelcome";

const InsideFrame = createContext(false);

/**
 * Marco de un paso: barra de progreso, título en barra retro, contenido, error del asistente y
 * SALTAR. `WelcomeWizard` ya envuelve cada vista: un `StepFrame` dentro de otro solo pinta sus
 * hijos, así no se duplican el progreso ni SALTAR.
 */
export function StepFrame({
  stepIndex,
  title,
  children,
  onSkipLabel = "SALTAR",
}: {
  stepIndex: number;
  title: string;
  children: ReactNode;
  /** Texto del botón de saltar (p. ej. «TERMINAR» en el último paso). */
  onSkipLabel?: string;
}) {
  const nested = useContext(InsideFrame);
  const { skip, pending, error } = useWelcome();
  const heading = useRef<HTMLSpanElement>(null);
  const shownStep = useRef(stepIndex);

  // Al cambiar de paso, el botón tocado desaparece: el foco pasa al encabezado nuevo para que
  // VoiceOver lo anuncie. En la primera carga no se mueve.
  useEffect(() => {
    if (shownStep.current === stepIndex) return;
    shownStep.current = stepIndex;
    heading.current?.focus();
  }, [stepIndex]);

  if (nested) return <>{children}</>;

  const current = stepIndex + 1;
  return (
    <InsideFrame.Provider value={true}>
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between font-mono text-xs font-bold uppercase">
            <span ref={heading} tabIndex={-1} className="focus:outline-none">
              {`Paso ${current} de ${WELCOME_STEP_COUNT}`}
              <span className="sr-only">{`: ${title}`}</span>
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Progreso de la bienvenida"
            aria-valuemin={1}
            aria-valuemax={WELCOME_STEP_COUNT}
            aria-valuenow={current}
            aria-valuetext={`Paso ${current} de ${WELCOME_STEP_COUNT}`}
            className="h-3 w-full border-2 border-(--line) bg-(--surface)"
          >
            <div
              className="h-full bg-(--accent)"
              style={{ width: `${(current / WELCOME_STEP_COUNT) * 100}%` }}
            />
          </div>
        </div>
        <Window title={title} collapsible={false}>
          <div className="flex flex-col gap-3">
            {children}
            <FormError message={error} />
          </div>
        </Window>
        <button
          type="button"
          onClick={() => void skip()}
          disabled={pending}
          className={`${ACTION_BUTTON} w-full`}
        >
          {onSkipLabel}
        </button>
      </div>
    </InsideFrame.Provider>
  );
}
