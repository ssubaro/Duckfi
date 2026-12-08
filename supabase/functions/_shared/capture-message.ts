// Textos que el Atajo de iOS muestra tal cual (spec §9).
import { formatMXN } from "./money.ts";

export interface CaptureResult {
  categoryName: string;
  amountCents: number;
  kind: "income" | "expense";
  /** Cuenta donde quedó el movimiento; se muestra al final si viene. */
  accountName?: string;
  /** true si la idempotency_key ya existía: no se registró nada nuevo. */
  duplicate?: boolean;
}

/**
 * "✓ Comida −$145.50 · Débito" / "✓ Sueldo +$1,000 · Débito"; si ya existía:
 * "✓ Ya registrado: Comida −$145.50 · Débito". Sin accountName se omite " · cuenta".
 * F2–F4 agregan "Te quedan $X hoy", "Comida al N%" y "Racha N días".
 */
export function formatCaptureMessage(r: CaptureResult): string {
  const sign = r.kind === "expense" ? "−" : "+";
  const prefix = r.duplicate ? "Ya registrado: " : "";
  const account = r.accountName ? ` · ${r.accountName}` : "";
  return `✓ ${prefix}${r.categoryName} ${sign}${formatMXN(r.amountCents)}${account}`;
}

export const CAPTURE_ERRORS = {
  unauthorized: "Token inválido. Revisa el Atajo en Ajustes › Atajo de iOS.",
  invalidAmount: "El monto debe ser mayor a 0 y hasta $100,000, con máximo 2 decimales.",
  unknownCategory: (category: string) => `No existe el rubro «${category}».`,
  noDefaultAccount: "Elige una cuenta para el Atajo en Ajustes › Cuentas.",
  unknownAccount: (account: string) => `No existe la cuenta «${account}».`,
  invalidBody: "Faltan datos: monto, rubro e idempotency_key.",
  rateLimited: "Demasiadas capturas seguidas. Espera un minuto.",
  voucherCategory: (allowed: string) => `Vales solo para: ${allowed}.`,
  internal: "No se guardó. Intenta de nuevo: nada se registró dos veces.",
  invalidDate: "La fecha del gasto no es válida: debe ser de los últimos 30 días.",
} as const;
