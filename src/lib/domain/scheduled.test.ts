import { describe, expect, it } from "vitest";
import { installmentAmounts, installmentProgress, occurrenceDates } from "./scheduled";

describe("occurrenceDates", () => {
  it("devuelve la fecha del día dentro del rango", () => {
    expect(occurrenceDates([15], "2026-12-01", "2026-12-31")).toEqual(["2026-12-15"]);
  });

  it("maneja quincena 15 y 31 a través de meses", () => {
    expect(occurrenceDates([15, 31], "2026-12-01", "2027-01-31")).toEqual([
      "2026-12-15",
      "2026-12-31",
      "2027-01-15",
      "2027-01-31",
    ]);
  });

  it("recorta el día 31 en meses cortos", () => {
    expect(occurrenceDates([31], "2027-02-01", "2027-04-30")).toEqual([
      "2027-02-28",
      "2027-03-31",
      "2027-04-30",
    ]);
  });

  it("febrero bisiesto sin repetir", () => {
    expect(occurrenceDates([29, 31], "2028-02-01", "2028-02-29")).toEqual(["2028-02-29"]);
  });

  it("30 y 31 en febrero dan una sola fecha", () => {
    expect(occurrenceDates([30, 31], "2027-02-01", "2027-02-28")).toEqual(["2027-02-28"]);
  });

  it("respeta rango parcial y from > to", () => {
    expect(occurrenceDates([15, 31], "2026-12-16", "2026-12-31")).toEqual(["2026-12-31"]);
    expect(occurrenceDates([15], "2026-12-31", "2026-12-01")).toEqual([]);
  });

  it("cruza de año", () => {
    expect(occurrenceDates([20], "2026-12-25", "2027-01-25")).toEqual(["2027-01-20"]);
  });

  it("incluye ambos extremos", () => {
    expect(occurrenceDates([10], "2026-12-10", "2026-12-10")).toEqual(["2026-12-10"]);
  });
});

describe("installmentAmounts", () => {
  it("el residuo va a la última cuota", () => {
    expect(installmentAmounts(1000, 3)).toEqual([333, 333, 334]);
  });

  it("reparte parejo cuando divide exacto", () => {
    expect(installmentAmounts(120000, 12)).toEqual(Array(12).fill(10000));
  });

  it("no oculta el caso degenerado", () => {
    expect(installmentAmounts(1, 3)).toEqual([0, 0, 1]);
  });

  it.each([
    [1000, 3],
    [99999, 7],
    [120000, 12],
    [5, 5],
    [1234567, 24],
  ])("suma el total (%i en %i)", (total, count) => {
    const parts = installmentAmounts(total, count);
    expect(parts).toHaveLength(count);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(total);
  });
});

describe("installmentProgress", () => {
  it("cuotas previas sin pagar aquí", () => {
    expect(installmentProgress({ total: 12, paidBefore: 3, paidCount: 0 })).toEqual({
      done: 3,
      current: 4,
      remaining: 9,
      finished: false,
    });
  });

  it("termina al completar todas", () => {
    expect(installmentProgress({ total: 12, paidBefore: 3, paidCount: 9 })).toEqual({
      done: 12,
      current: 12,
      remaining: 0,
      finished: true,
    });
  });
});
