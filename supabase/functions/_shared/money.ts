// Copia Deno-compatible (sin imports) de src/lib/domain/money.ts.
// Paridad fijada por capture-message.test.ts: si cambias una, cambia la otra.

const MINUS = "−";
const HIDDEN = "$■■■■";
const MAX_NUMBER_CENTS = 10_000_000; // $100,000.00

export interface FormatMXNOptions {
  /** Mask the amount (privacy mode). */
  hidden?: boolean;
}

/** Formats integer cents as MXN: drops ".00", "," for thousands, U+2212 for negatives. */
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

/** Converts a numeric amount (e.g. from a JSON API) to integer cents; null if invalid. */
export function amountNumberToCents(n: number): number | null {
  if (!Number.isFinite(n) || n <= 0) return null;
  const cents = Math.round(n * 100);
  if (Math.abs(cents - n * 100) > Number.EPSILON * Math.max(1, cents) * 8) return null;
  if (cents <= 0 || cents > MAX_NUMBER_CENTS) return null;
  return cents;
}
