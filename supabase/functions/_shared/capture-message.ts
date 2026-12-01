// Textos que el Atajo de iOS muestra tal cual (spec §9).
import { formatMXN } from "./money.ts";

export interface CaptureResult {
  categoryName: string;
  amountCents: number;
  kind: "income" | "expense";
  /** true si la idempotency_key ya existía: no se registró nada nuevo. */
  duplicate?: boolean;
}

/**
 * "✓ Comida −$145.50" / "✓ Sueldo +$1,000"; si ya existía: "✓ Ya registrado: Comida −$145.50".
 * F2–F4 agregan "Te quedan $X hoy", "Comida al N%" y "Racha N días".
 */
export function formatCaptureMessage(r: CaptureResult): string {
  const sign = r.kind === "expense" ? "−" : "+";
  const prefix = r.duplicate ? "Ya registrado: " : "";
  return `✓ ${prefix}${r.categoryName} ${sign}${formatMXN(r.amountCents)}`;
}

export const CAPTURE_ERRORS = {
  unauthorized: "Token inválido. Revisa el Atajo en Ajustes › Atajo de iOS.",
  invalidAmount: "El monto debe ser mayor a 0 y hasta $100,000, con máximo 2 decimales.",
  unknownCategory: (category: string) => `No existe el rubro «${category}».`,
  noDefaultAccount: "Elige una cuenta para el Atajo en Ajustes › Cuentas.",
  invalidBody: "Faltan datos: monto, rubro e idempotency_key.",
  rateLimited: "Demasiadas capturas seguidas. Espera un minuto.",
  internal: "No se guardó. Intenta de nuevo: nada se registró dos veces.",
} as const;
