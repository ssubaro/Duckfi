import { describe, expect, it } from "vitest";
import { formatMXN } from "./money";

describe("formatMXN", () => {
  it("formats cents with decimals", () => expect(formatMXN(14550)).toBe("$145.50"));
  it("omits .00", () => expect(formatMXN(14500)).toBe("$145"));
  it("formats zero", () => expect(formatMXN(0)).toBe("$0"));
  it("uses U+2212 for negatives", () => expect(formatMXN(-14500)).toBe("−$145"));
  it("groups thousands", () => expect(formatMXN(123456700)).toBe("$1,234,567"));
  it("supports bigint and pads cents", () => expect(formatMXN(5n)).toBe("$0.05"));
  it("hides the amount", () => expect(formatMXN(14550, { hidden: true })).toBe("$••••"));
  it("formats negative with decimals", () => expect(formatMXN(-5n)).toBe("−$0.05"));
});

describe("formatMXN validation", () => {
  it("rejects non-integer or unsafe cents", () => {
    expect(() => formatMXN(1.5)).toThrow(RangeError);
    expect(() => formatMXN(Number.NaN)).toThrow(RangeError);
  });
});
