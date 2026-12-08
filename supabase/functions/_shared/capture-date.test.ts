import { describe, expect, it } from "vitest";
import { CAPTURE_ERRORS } from "./capture-message.ts";
import { parseOccurredAt } from "./capture-date.ts";

describe("parseOccurredAt (fecha real del gasto que manda el Atajo)", () => {
  it("sin fecha → null (Duckfi usa la hora en que llega)", () => {
    expect(parseOccurredAt(undefined)).toEqual({ ok: true, value: null });
    expect(parseOccurredAt(null)).toEqual({ ok: true, value: null });
    expect(parseOccurredAt("  ")).toEqual({ ok: true, value: null });
  });

  it("ISO 8601 con zona horaria, como lo formatea Atajos → instante en UTC", () => {
    expect(parseOccurredAt("2026-12-05T09:30:15-06:00")).toEqual({
      ok: true,
      value: "2026-12-05T15:30:15.000Z",
    });
    expect(parseOccurredAt("2026-12-05T15:30:15Z")).toEqual({
      ok: true,
      value: "2026-12-05T15:30:15.000Z",
    });
    expect(parseOccurredAt("2026-12-05T09:30-0600")).toEqual({
      ok: true,
      value: "2026-12-05T15:30:00.000Z",
    });
  });

  it.each([
    "ayer",
    "2026-12-05", // sin hora: ambiguo
    "2026-12-05T09:30:15", // sin zona: ambiguo
    "2026-13-45T09:30:15-06:00",
    "2026-11-31T09:30:15-06:00", // 31 de noviembre no existe
    "x".repeat(60),
  ])("«%s» → error legible", (raw) => {
    expect(parseOccurredAt(raw)).toEqual({ ok: false, error: CAPTURE_ERRORS.invalidDate });
  });
});

describe("CAPTURE_ERRORS.invalidDate", () => {
  it("explica la regla sin jerga", () => {
    expect(CAPTURE_ERRORS.invalidDate).toBe(
      "La fecha del gasto no es válida: debe ser de los últimos 30 días.",
    );
  });
});
