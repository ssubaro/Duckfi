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
  it("día 29–31: en un mes corto renueva el último día", () => {
    // 31 en febrero → 28; el ciclo siguiente vuelve al 31.
    expect(valesMonth("2027-02-27", 31)).toEqual({
      start: "2027-01-31",
      nextRenewal: "2027-02-28",
    });
    expect(valesMonth("2027-02-28", 31)).toEqual({
      start: "2027-02-28",
      nextRenewal: "2027-03-31",
    });
    expect(valesMonth("2027-03-30", 31)).toEqual({
      start: "2027-02-28",
      nextRenewal: "2027-03-31",
    });
    expect(valesMonth("2027-04-30", 31)).toEqual({
      start: "2027-04-30",
      nextRenewal: "2027-05-31",
    });
  });
  it("día 30 en febrero bisiesto y cruce de año", () => {
    expect(valesMonth("2028-02-29", 30)).toEqual({
      start: "2028-02-29",
      nextRenewal: "2028-03-30",
    });
    expect(valesMonth("2027-01-05", 30)).toEqual({
      start: "2026-12-30",
      nextRenewal: "2027-01-30",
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
