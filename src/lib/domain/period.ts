export type PeriodType = "quincena" | "mes";
/** Calendar date in Mexico City time, `YYYY-MM-DD`. */
export type LocalDate = string;

const WEEKDAYS_LONG = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

export interface Period {
  type: PeriodType;
  start: LocalDate;
  end: LocalDate;
}

const TIME_ZONE = "America/Mexico_City";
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
const MONTHS_LONG = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

const pad = (n: number, width = 2) => String(n).padStart(width, "0");
const daysInMonth = (year: number, month: number) =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();
const parseDate = (d: LocalDate) => {
  const [year = 0, month = 1, day = 1] = d.split("-").map(Number);
  return { year, month, day };
};
const fmt = (year: number, month: number, day: number) =>
  `${pad(year, 4)}-${pad(month)}-${pad(day)}`;

export function periodContaining(d: LocalDate, type: PeriodType): Period {
  const { year, month, day } = parseDate(d);
  const last = daysInMonth(year, month);
  if (type === "mes") return { type, start: fmt(year, month, 1), end: fmt(year, month, last) };
  return day <= 15
    ? { type, start: fmt(year, month, 1), end: fmt(year, month, 15) }
    : { type, start: fmt(year, month, 16), end: fmt(year, month, last) };
}

/** Moves a period `delta` periods (negative = backwards). */
export function shiftPeriod(p: Period, delta: number): Period {
  const { year, month, day } = parseDate(p.start);
  const perMonth = p.type === "quincena" ? 2 : 1;
  const index =
    (year * 12 + (month - 1)) * perMonth + (p.type === "quincena" && day > 15 ? 1 : 0) + delta;
  const monthIndex = Math.floor(index / perMonth);
  const half = index - monthIndex * perMonth;
  const newYear = Math.floor(monthIndex / 12);
  const newMonth = (monthIndex % 12) + 1;
  return periodContaining(fmt(newYear, newMonth, half === 1 ? 16 : 1), p.type);
}

export function periodLabel(p: Period): string {
  const start = parseDate(p.start);
  const end = parseDate(p.end);
  if (p.type === "mes") return `${MONTHS_LONG[start.month - 1]} ${start.year}`;
  return `${start.day}–${end.day} ${MONTHS_SHORT[start.month - 1]} ${start.year}`;
}

/** "Lunes 30 de noviembre" (screen headers). */
export function longDateLabel(d: LocalDate): string {
  const { year, month, day } = parseDate(d);
  const weekday = WEEKDAYS_LONG[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  return `${weekday} ${day} de ${MONTHS_LONG[month - 1]}`;
}

interface WallTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const zoneFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function wallTimeOf(instant: Date): WallTime {
  const parts: Record<string, number> = {};
  for (const part of zoneFormatter.formatToParts(instant)) {
    if (part.type !== "literal") parts[part.type] = Number(part.value);
  }
  return {
    year: parts.year ?? 0,
    month: parts.month ?? 1,
    day: parts.day ?? 1,
    hour: parts.hour ?? 0,
    minute: parts.minute ?? 0,
    second: parts.second ?? 0,
  };
}

const wallAsUtcMs = (w: WallTime) =>
  Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second);

/** UTC instant for a wall-clock time in Mexico City; the zone offset is computed, not hardcoded. */
function zonedToUtc(w: WallTime): Date {
  const wanted = wallAsUtcMs(w);
  let guess = wanted;
  // Two passes settle the offset even if the guess lands across a DST boundary.
  for (let i = 0; i < 2; i++) {
    guess = wanted - (wallAsUtcMs(wallTimeOf(new Date(guess))) - guess);
  }
  return new Date(guess);
}

function startOfDayUtc(d: LocalDate): Date {
  const { year, month, day } = parseDate(d);
  return zonedToUtc({ year, month, day, hour: 0, minute: 0, second: 0 });
}

/** UTC range of a period: `from` inclusive, `to` exclusive (start of the day after `end`). */
export function periodToUtcRange(p: Period): { from: string; to: string } {
  const { year, month, day } = parseDate(p.end);
  const next = new Date(Date.UTC(year, month - 1, day + 1));
  const nextDate = fmt(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate());
  return { from: startOfDayUtc(p.start).toISOString(), to: startOfDayUtc(nextDate).toISOString() };
}

/** Rango UTC de fechas locales: `from` inclusivo (inicio de `start`), `to` exclusivo (inicio de `endExclusive`). */
export function localRangeToUtc(
  start: LocalDate,
  endExclusive: LocalDate,
): { from: string; to: string } {
  return {
    from: startOfDayUtc(start).toISOString(),
    to: startOfDayUtc(endExclusive).toISOString(),
  };
}

export function localDateOf(instant: string | Date): LocalDate {
  const w = wallTimeOf(typeof instant === "string" ? new Date(instant) : instant);
  return fmt(w.year, w.month, w.day);
}

export function todayLocal(now: Date = new Date()): LocalDate {
  return localDateOf(now);
}

export function isPeriodClosed(p: Period, today: LocalDate): boolean {
  return p.end < today;
}

/** ISO instant -> `YYYY-MM-DDTHH:mm` in Mexico City, for `<input type="datetime-local">`. */
export function toDateTimeLocalInput(instant: string): string {
  const w = wallTimeOf(new Date(instant));
  return `${fmt(w.year, w.month, w.day)}T${pad(w.hour)}:${pad(w.minute)}`;
}

/** `YYYY-MM-DDTHH:mm` (Mexico City wall time) -> ISO UTC string. */
export function fromDateTimeLocalInput(value: string): string {
  const [date = "", time = ""] = value.split("T");
  const { year, month, day } = parseDate(date);
  const [hour = 0, minute = 0] = time.split(":").map(Number);
  return zonedToUtc({ year, month, day, hour, minute, second: 0 }).toISOString();
}
