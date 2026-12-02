import { describe, expect, it } from "vitest";
import {
  fromDateTimeLocalInput,
  isPeriodClosed,
  localDateOf,
  longDateLabel,
  periodContaining,
  periodLabel,
  periodToUtcRange,
  shiftPeriod,
  toDateTimeLocalInput,
  todayLocal,
} from "./period";

describe("periodContaining", () => {
  it("first half", () =>
    expect(periodContaining("2026-12-15", "quincena")).toEqual({
      type: "quincena",
      start: "2026-12-01",
      end: "2026-12-15",
    }));
  it("second half", () =>
    expect(periodContaining("2026-12-16", "quincena")).toEqual({
      type: "quincena",
      start: "2026-12-16",
      end: "2026-12-31",
    }));
  it("leap february", () =>
    expect(periodContaining("2028-02-20", "quincena").end).toBe("2028-02-29"));
  it("non-leap february", () =>
    expect(periodContaining("2027-02-20", "quincena").end).toBe("2027-02-28"));
  it("month", () =>
    expect(periodContaining("2026-12-15", "mes")).toEqual({
      type: "mes",
      start: "2026-12-01",
      end: "2026-12-31",
    }));
});

describe("shiftPeriod", () => {
  it("quincena back across year", () =>
    expect(shiftPeriod(periodContaining("2027-01-05", "quincena"), -1)).toEqual(
      periodContaining("2026-12-20", "quincena"),
    ));
  it("quincena forward", () =>
    expect(shiftPeriod(periodContaining("2026-12-20", "quincena"), 1)).toEqual(
      periodContaining("2027-01-01", "quincena"),
    ));
  it("quincena multiple", () =>
    expect(shiftPeriod(periodContaining("2026-12-01", "quincena"), 3)).toEqual(
      periodContaining("2027-01-16", "quincena"),
    ));
  it("month forward across year", () =>
    expect(shiftPeriod(periodContaining("2026-12-10", "mes"), 1)).toEqual(
      periodContaining("2027-01-01", "mes"),
    ));
  it("month back", () =>
    expect(shiftPeriod(periodContaining("2027-01-10", "mes"), -13)).toEqual(
      periodContaining("2025-12-01", "mes"),
    ));
  it("delta 0", () => {
    const p = periodContaining("2026-12-10", "mes");
    expect(shiftPeriod(p, 0)).toEqual(p);
  });
});

describe("periodLabel", () => {
  it("first quincena", () =>
    expect(periodLabel(periodContaining("2026-12-01", "quincena"))).toBe("1–15 dic 2026"));
  it("second quincena", () =>
    expect(periodLabel(periodContaining("2026-12-20", "quincena"))).toBe("16–31 dic 2026"));
  it("month", () =>
    expect(periodLabel(periodContaining("2026-12-20", "mes"))).toBe("diciembre 2026"));
  it("short month end", () =>
    expect(periodLabel(periodContaining("2027-02-20", "quincena"))).toBe("16–28 feb 2027"));
});

describe("periodToUtcRange", () => {
  it("converts CDMX bounds to UTC, end exclusive", () =>
    expect(periodToUtcRange(periodContaining("2026-12-20", "quincena"))).toEqual({
      from: "2026-12-16T06:00:00.000Z",
      to: "2027-01-01T06:00:00.000Z",
    }));
});

describe("local dates", () => {
  it("localDateOf uses Mexico City", () => {
    expect(localDateOf("2027-01-01T05:30:00Z")).toBe("2026-12-31");
    expect(localDateOf(new Date("2027-01-01T06:00:00Z"))).toBe("2027-01-01");
  });
  it("todayLocal", () => expect(todayLocal(new Date("2027-01-01T05:59:00Z"))).toBe("2026-12-31"));
  it("todayLocal defaults to now", () => expect(todayLocal()).toMatch(/^\d{4}-\d{2}-\d{2}$/));
});

describe("isPeriodClosed", () => {
  const p = periodContaining("2026-12-01", "quincena");
  it("open on its last day", () => expect(isPeriodClosed(p, "2026-12-15")).toBe(false));
  it("closed the day after", () => expect(isPeriodClosed(p, "2026-12-16")).toBe(true));
});

describe("datetime-local", () => {
  it("round trips", () => {
    expect(fromDateTimeLocalInput("2026-12-31T23:30")).toBe("2027-01-01T05:30:00.000Z");
    expect(toDateTimeLocalInput("2027-01-01T05:30:00.000Z")).toBe("2026-12-31T23:30");
  });
  it("midnight is 00:00, not 24:00", () =>
    expect(toDateTimeLocalInput("2027-01-01T06:00:00.000Z")).toBe("2027-01-01T00:00"));
});

describe("DST (offset derived from the zone)", () => {
  it("uses UTC-5 during Mexico's 2021 summer time", () => {
    expect(fromDateTimeLocalInput("2021-07-01T12:00")).toBe("2021-07-01T17:00:00.000Z");
    expect(toDateTimeLocalInput("2021-07-01T17:00:00.000Z")).toBe("2021-07-01T12:00");
  });
});

describe("longDateLabel", () => {
  it("día de la semana con mayúscula, día y mes", () => {
    expect(longDateLabel("2026-11-30")).toBe("Lunes 30 de noviembre");
    expect(longDateLabel("2026-12-06")).toBe("Domingo 6 de diciembre");
    expect(longDateLabel("2027-01-02")).toBe("Sábado 2 de enero");
  });
});
