import type { LocalDate } from "./period";

const MONTHS_SHORT = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];

const pad = (n: number, width = 2) => String(n).padStart(width, "0");
const fmt = (year: number, month: number, day: number) =>
  `${pad(year, 4)}-${pad(month)}-${pad(day)}`;

/** Fecha de renovación en un mes; si el día no existe (29–31), el último del mes (month 1–12, puede desbordar año hacia ambos lados). */
function renewalIn(year: number, month: number, day: number): LocalDate {
  const index = year * 12 + (month - 1);
  const y = Math.floor(index / 12);
  const m = (index % 12) + 1;
  // Día 0 del mes siguiente = último día de este.
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return fmt(y, m, Math.min(day, last));
}

/**
 * Mes de vales que contiene `today` para una cuenta con renovación el `renewalDay` (1–31; en
 * meses cortos, el último día): `start` es la última renovación ≤ hoy y `nextRenewal` la siguiente
 * (exclusiva).
 */
export function valesMonth(
  today: LocalDate,
  renewalDay: number,
): { start: LocalDate; nextRenewal: LocalDate } {
  const [year = 0, month = 1] = today.split("-").map(Number);
  const startMonth = today >= renewalIn(year, month, renewalDay) ? month : month - 1;
  return {
    start: renewalIn(year, startMonth, renewalDay),
    nextRenewal: renewalIn(year, startMonth + 1, renewalDay),
  };
}

/** "Se renuevan el 28 dic". */
export function renewalLabel(d: LocalDate): string {
  const [, month = 1, day = 1] = d.split("-").map(Number);
  return `Se renuevan el ${day} ${MONTHS_SHORT[month - 1]}`;
}
