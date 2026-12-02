import { describe, expect, it } from "vitest";
import { parsePeriodType, periodsBack, resolvePeriod } from "./period-query";

describe("parsePeriodType", () => {
  it("acepta quincena y mes", () => {
    expect(parsePeriodType("quincena", "mes")).toBe("quincena");
    expect(parsePeriodType("mes", "quincena")).toBe("mes");
  });

  it("cualquier otro valor usa el de respaldo", () => {
    expect(parsePeriodType("", "mes")).toBe("mes");
    expect(parsePeriodType("semana", "quincena")).toBe("quincena");
    expect(parsePeriodType("MES", "quincena")).toBe("quincena");
  });
});

describe("resolvePeriod", () => {
  const today = "2026-12-01";

  it("sin parámetro (o mal formado) devuelve el periodo actual", () => {
    expect(resolvePeriod("", "quincena", today)).toEqual({
      type: "quincena",
      start: "2026-12-01",
      end: "2026-12-15",
    });
    expect(resolvePeriod("2026-11", "mes", today)).toEqual({
      type: "mes",
      start: "2026-12-01",
      end: "2026-12-31",
    });
    expect(resolvePeriod("x2026-11-16", "quincena", today).start).toBe("2026-12-01");
  });

  it("acepta el inicio de un periodo pasado", () => {
    expect(resolvePeriod("2026-11-16", "quincena", today)).toEqual({
      type: "quincena",
      start: "2026-11-16",
      end: "2026-11-30",
    });
    expect(resolvePeriod("2026-10-01", "mes", today)).toEqual({
      type: "mes",
      start: "2026-10-01",
      end: "2026-10-31",
    });
  });

  it("rechaza una fecha que no es inicio de periodo", () => {
    expect(resolvePeriod("2026-11-17", "quincena", today).start).toBe("2026-12-01");
    expect(resolvePeriod("2026-11-16", "mes", today).start).toBe("2026-12-01");
  });

  it("rechaza periodos futuros", () => {
    expect(resolvePeriod("2026-12-16", "quincena", today).start).toBe("2026-12-01");
    expect(resolvePeriod("2027-01-01", "mes", today).start).toBe("2026-12-01");
  });

  it("acepta hasta 12 periodos atrás (o maxBack) y no más", () => {
    expect(resolvePeriod("2026-06-01", "quincena", today).start).toBe("2026-06-01");
    expect(resolvePeriod("2026-05-16", "quincena", today).start).toBe("2026-12-01");
    expect(resolvePeriod("2025-12-01", "mes", today).start).toBe("2025-12-01");
    expect(resolvePeriod("2025-11-01", "mes", today).start).toBe("2026-12-01");
    expect(resolvePeriod("2026-11-01", "mes", today, 1).start).toBe("2026-11-01");
    expect(resolvePeriod("2026-10-01", "mes", today, 1).start).toBe("2026-12-01");
  });
});

describe("periodsBack", () => {
  const current = { type: "quincena", start: "2026-12-01", end: "2026-12-15" } as const;

  it("cuenta los periodos entre uno pasado y el actual", () => {
    expect(periodsBack(current, current)).toBe(0);
    expect(periodsBack({ type: "quincena", start: "2026-11-16", end: "2026-11-30" }, current)).toBe(
      1,
    );
    expect(periodsBack({ type: "quincena", start: "2026-06-01", end: "2026-06-15" }, current)).toBe(
      12,
    );
    expect(
      periodsBack(
        { type: "mes", start: "2025-12-01", end: "2025-12-31" },
        { type: "mes", start: "2026-12-01", end: "2026-12-31" },
      ),
    ).toBe(12);
  });
});
