const MINUS = "−";
const HIDDEN = "$••••";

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
