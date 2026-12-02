import {
  periodContaining,
  shiftPeriod,
  type LocalDate,
  type Period,
  type PeriodType,
} from "./period";

/** Query params `?type=` y `?period=` de Movimientos e Inicio. */
export function parsePeriodType(v: string, fallback: PeriodType): PeriodType {
  return v === "quincena" || v === "mes" ? v : fallback;
}

/**
 * The `period` param must be a real period start within the last `maxBack` periods; else
 * the current one.
 */
export function resolvePeriod(
  param: string,
  type: PeriodType,
  today: LocalDate,
  maxBack = 12,
): Period {
  const current = periodContaining(today, type);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(param)) return current;
  const candidate = periodContaining(param, type);
  const oldest = shiftPeriod(current, -maxBack);
  const valid =
    candidate.start === param &&
    candidate.start >= oldest.start &&
    candidate.start <= current.start;
  return valid ? candidate : current;
}

/** How many periods `p` is behind `current` (same type; 0 when it is the current one). */
export function periodsBack(p: Period, current: Period): number {
  let n = 0;
  let cursor = current;
  while (cursor.start > p.start) {
    cursor = shiftPeriod(cursor, -1);
    n++;
  }
  return n;
}
