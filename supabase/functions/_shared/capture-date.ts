// Fecha real del gasto que manda el Atajo (por ejemplo, uno guardado sin internet que se envía
// después). Sin imports externos: lo usan la Edge Function (Deno) y Vitest.
// El rango permitido (≤ 10 min en el futuro, ≤ 30 días atrás) lo revisa capture_transaction con
// el reloj de la base de datos.
import { CAPTURE_ERRORS } from "./capture-message.ts";

// Fecha y hora con zona horaria obligatoria: sin zona, la hora sería ambigua.
const ISO_WITH_ZONE =
  /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])T([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.\d{1,6})?)?(Z|[+-](?:[01]\d|2[0-3]):?[0-5]\d)$/;

export type OccurredAtResult = { ok: true; value: string | null } | { ok: false; error: string };

/** null/vacío → { ok, value: null }; ISO 8601 con zona → instante en UTC (toISOString). */
export function parseOccurredAt(raw: string | null | undefined): OccurredAtResult {
  const trimmed = raw?.trim() ?? "";
  if (trimmed === "") return { ok: true, value: null };
  if (trimmed.length > 40) return { ok: false, error: CAPTURE_ERRORS.invalidDate };

  const match = ISO_WITH_ZONE.exec(trimmed);
  if (!match) return { ok: false, error: CAPTURE_ERRORS.invalidDate };

  // "-0600" → "-06:00" para que Date lo entienda igual en Deno y Node.
  const zone = match[7]!;
  const normalized =
    zone === "Z" || zone.includes(":")
      ? trimmed
      : `${trimmed.slice(0, -zone.length)}${zone.slice(0, 3)}:${zone.slice(3)}`;
  const ms = Date.parse(normalized);
  if (Number.isNaN(ms)) return { ok: false, error: CAPTURE_ERRORS.invalidDate };

  // Rechaza fechas que Date "corrige" (31 de noviembre → 1 de diciembre).
  const [, y, mo, d] = match;
  const local = new Date(Date.UTC(Number(y), Number(mo) - 1, Number(d)));
  if (local.getUTCMonth() !== Number(mo) - 1 || local.getUTCDate() !== Number(d)) {
    return { ok: false, error: CAPTURE_ERRORS.invalidDate };
  }
  return { ok: true, value: new Date(ms).toISOString() };
}
