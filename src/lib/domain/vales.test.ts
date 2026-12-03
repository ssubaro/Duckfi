import { describe, expect, it } from "vitest";
import { renewalLabel, valesMonth } from "./vales";

describe("valesMonth", () => {
  it("antes del día de renovación el mes empezó el mes anterior", () => {
    expect(valesMonth("2026-12-03", 28)).toEqual({
      start: "2026-11-28",
      nextRenewal: "2026-12-28",
    });
  });
  it("el día de renovación inicia un mes nuevo", () => {
    expect(valesMonth("2026-12-28", 28)).toEqual({
      start: "2026-12-28",
      nextRenewal: "2027-01-28",
    });
  });
  it("cruza el año hacia atrás y hacia adelante", () => {
    expect(valesMonth("2027-01-05", 28)).toEqual({
      start: "2026-12-28",
      nextRenewal: "2027-01-28",
    });
    expect(valesMonth("2026-01-05", 28)).toEqual({
      start: "2025-12-28",
      nextRenewal: "2026-01-28",
    });
  });
  it("renovación el día 1", () => {
    expect(valesMonth("2026-12-01", 1)).toEqual({ start: "2026-12-01", nextRenewal: "2027-01-01" });
    expect(valesMonth("2026-12-31", 1)).toEqual({ start: "2026-12-01", nextRenewal: "2027-01-01" });
  });
});

describe("renewalLabel", () => {
  it("día y mes corto", () => {
    expect(renewalLabel("2027-01-28")).toBe("Se renuevan el 28 ene");
    expect(renewalLabel("2026-12-28")).toBe("Se renuevan el 28 dic");
  });
});
