const MINUS = "−";
const HIDDEN = "$■■■■";

export interface FormatMXNOptions {
  /** Mask the amount (privacy mode). */
  hidden?: boolean;
}

/**
 * Formats an amount in integer cents as MXN. Pure integer arithmetic (no float division).
 * Drops ".00", uses "," for thousands and U+2212 for negatives.
 */
export function formatMXN(cents: number | bigint, opts: FormatMXNOptions = {}): string {
  if (opts.hidden) return HIDDEN;

  if (typeof cents === "number" && !Number.isSafeInteger(cents)) {
    throw new RangeError("cents must be a safe integer");
  }

  const value = BigInt(cents);
  const negative = value < 0n;
  const abs = negative ? -value : value;

  const units = (abs / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const rest = abs % 100n;
  const decimals = rest === 0n ? "" : `.${rest.toString().padStart(2, "0")}`;

  return `${negative ? MINUS : ""}$${units}${decimals}`;
}

/**
 * Compact amount for chart axes/labels: "$850", "$9.8k", "$12k", "$1.2M" (no trailing ".0").
 * Hidden mode returns "■■■" (no "$").
 */
export function formatCompactMXN(cents: number, opts: FormatMXNOptions = {}): string {
  if (opts.hidden) return "■■■";
  const sign = cents < 0 ? MINUS : "";
  const units = Math.abs(cents) / 100;
  const trim = (n: number) => n.toFixed(1).replace(/\.0$/, "");
  if (units < 1000) return `${sign}$${Math.round(units)}`;
  const k = Math.round((units / 1000) * 10) / 10;
  if (k < 1000) return `${sign}$${trim(k)}k`;
  return `${sign}$${trim(units / 1_000_000)}M`;
}

const MAX_INPUT_CENTS = 1_000_000_000; // $10,000,000.00
const MAX_NUMBER_CENTS = 10_000_000; // $100,000.00

/**
 * Parses user-typed text ("145", "145.5", "1,234.50", "$1,234.50") into integer cents.
 * Returns null when empty, ≤ 0, more than 2 decimals, malformed or above $10,000,000.00.
 */
export function parseAmountToCents(input: string): number | null {
  const cleaned = input.replace(/\s/g, "").replace(/^\$/, "");
  const match = /^(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match) return null;
  const units = Number((match[1] ?? "").replace(/,/g, ""));
  const decimals = Number((match[2] ?? "").padEnd(2, "0"));
  const cents = units * 100 + decimals;
  if (!Number.isSafeInteger(cents) || cents <= 0 || cents > MAX_INPUT_CENTS) return null;
  return cents;
}

/**
 * Like parseAmountToCents but also accepts 0 and negatives (e.g. credit-card debt: "-1,500").
 * Returns null when empty, malformed, more than 2 decimals or beyond ±$10,000,000.00.
 */
export function parseSignedAmountToCents(input: string): number | null {
  const cleaned = input.replace(/\s/g, "");
  const negative = cleaned.startsWith("-");
  const unsigned = negative ? cleaned.slice(1) : cleaned;
  if (/^\$?0(?:\.0{1,2})?$/.test(unsigned)) return 0;
  const abs = parseAmountToCents(unsigned);
  if (abs === null) return null;
  return negative ? -abs : abs;
}

/** Converts a numeric amount (e.g. from a JSON API) to integer cents; null if invalid. */
export function amountNumberToCents(n: number): number | null {
  if (!Number.isFinite(n) || n <= 0) return null;
  const cents = Math.round(n * 100);
  if (Math.abs(cents - n * 100) > Number.EPSILON * Math.max(1, cents) * 8) return null;
  if (cents <= 0 || cents > MAX_NUMBER_CENTS) return null;
  return cents;
}
