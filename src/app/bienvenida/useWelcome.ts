"use client";

import { createContext, useContext } from "react";

export interface WelcomeContextValue {
  /** Paso actual (0–6). */
  step: number;
  /** Verdadero en el último paso: `next()` y `skip()` terminan la bienvenida. */
  isLast: boolean;
  /** Hay una acción en curso (avanzar o terminar): los botones quedan deshabilitados. */
  pending: boolean;
  /** Error de avanzar/terminar (el marco lo muestra en `role="alert"`). */
  error: string | null;
  /** Termina el paso con lo que ya guardó: guarda el paso, refresca datos y avanza (o termina). */
  next: () => Promise<void>;
  /** Salta el paso sin crear nada; avanza igual que `next()`. */
  skip: () => Promise<void>;
}

export const WelcomeContext = createContext<WelcomeContextValue | null>(null);

/** Control del asistente para los pasos. Solo dentro de `WelcomeWizard`. */
export function useWelcome(): WelcomeContextValue {
  const value = useContext(WelcomeContext);
  if (!value) throw new Error("useWelcome debe usarse dentro de WelcomeWizard");
  return value;
}
