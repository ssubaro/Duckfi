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

/** Fecha del día de renovación en un mes (month 1–12, puede desbordar año hacia ambos lados). */
function renewalIn(year: number, month: number, day: number): LocalDate {
  const index = year * 12 + (month - 1);
  return fmt(Math.floor(index / 12), (index % 12) + 1, day);
}

/**
 * Mes de vales que contiene `today` para una cuenta con renovación el `renewalDay` (1–28, así
 * existe en todos los meses): `start` es la última renovación ≤ hoy y `nextRenewal` la siguiente
 * (exclusiva).
 */
export function valesMonth(
  today: LocalDate,
  renewalDay: number,
): { start: LocalDate; nextRenewal: LocalDate } {
  const [year = 0, month = 1, day = 1] = today.split("-").map(Number);
  const startMonth = day >= renewalDay ? month : month - 1;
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
