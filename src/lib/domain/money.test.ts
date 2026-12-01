import { describe, expect, it } from "vitest";
import {
  amountNumberToCents,
  formatCompactMXN,
  formatMXN,
  parseAmountToCents,
  parseSignedAmountToCents,
} from "./money";

describe("formatMXN", () => {
  it("formats cents with decimals", () => expect(formatMXN(14550)).toBe("$145.50"));
  it("omits .00", () => expect(formatMXN(14500)).toBe("$145"));
  it("formats zero", () => expect(formatMXN(0)).toBe("$0"));
  it("uses U+2212 for negatives", () => expect(formatMXN(-14500)).toBe("−$145"));
  it("groups thousands", () => expect(formatMXN(123456700)).toBe("$1,234,567"));
  it("supports bigint and pads cents", () => expect(formatMXN(5n)).toBe("$0.05"));
  it("hides the amount", () => expect(formatMXN(14550, { hidden: true })).toBe("$■■■■"));
  it("formats negative with decimals", () => expect(formatMXN(-5n)).toBe("−$0.05"));
});

describe("formatMXN validation", () => {
  it("rejects non-integer or unsafe cents", () => {
    expect(() => formatMXN(1.5)).toThrow(RangeError);
    expect(() => formatMXN(Number.NaN)).toThrow(RangeError);
  });
});

describe("parseAmountToCents", () => {
  it.each([
    ["145", 14500],
    ["145.5", 14550],
    ["1,234.50", 123450],
    ["$1,234.50", 123450],
    [" $ 0.05 ", 5],
    ["10,000,000.00", 1000000000],
  ])("parses %s", (input, expected) => expect(parseAmountToCents(input)).toBe(expected));

  it.each([[""], ["  "], ["0"], ["-5"], ["abc"], ["1.234"], ["10,000,000.01"], ["1.2.3"], ["$"]])(
    "rejects %j",
    (input) => expect(parseAmountToCents(input)).toBeNull(),
  );
});

describe("amountNumberToCents", () => {
  it.each([
    [145.5, 14550],
    [0.3, 30],
    [0.1 + 0.2, 30],
    [100000, 10000000],
    [99999.99, 9999999],
  ])("converts %s", (n, expected) => expect(amountNumberToCents(n)).toBe(expected));

  it.each([
    [0.001],
    [99999.99999],
    [5000.000001],
    [1.0000001],
    [100000.01],
    [-5],
    [0],
    [Number.NaN],
    [Number.POSITIVE_INFINITY],
  ])("rejects %s", (n) => expect(amountNumberToCents(n)).toBeNull());
});

describe("parseSignedAmountToCents", () => {
  it.each([
    ["0", 0],
    ["1500", 150000],
    ["-1,500", -150000],
    ["-$1,500.50", -150050],
    ["$1,234.50", 123450],
    ["-0.05", -5],
    ["10,000,000", 1000000000],
    ["-10,000,000", -1000000000],
  ])("parses %j", (input, expected) => expect(parseSignedAmountToCents(input)).toBe(expected));

  it.each([
    [""],
    ["  "],
    ["1.234"],
    ["abc"],
    ["--5"],
    ["-"],
    ["1.2.3"],
    ["10,000,000.01"],
    ["-10,000,001"],
  ])("rejects %j", (input) => expect(parseSignedAmountToCents(input)).toBeNull());
});

describe("formatCompactMXN", () => {
  it("formats compact amounts", () => {
    expect(formatCompactMXN(984000)).toBe("$9.8k");
    expect(formatCompactMXN(1200000)).toBe("$12k");
    expect(formatCompactMXN(85000)).toBe("$850");
    expect(formatCompactMXN(123000000)).toBe("$1.2M");
    expect(formatCompactMXN(-510000)).toBe("−$5.1k");
    expect(formatCompactMXN(0)).toBe("$0");
  });
  it("promotes rounding overflow to M", () => expect(formatCompactMXN(99996000)).toBe("$1M"));
  it("hides the amount", () => expect(formatCompactMXN(984000, { hidden: true })).toBe("■■■"));
});
