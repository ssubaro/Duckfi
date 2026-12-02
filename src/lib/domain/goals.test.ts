import { describe, expect, it } from "vitest";
import {
  averageContributionCents,
  contributedInPeriod,
  contributionDateLabel,
  goalChartGeometry,
  goalHistory,
  goalPct,
  goalProjection,
  goalStatusText,
  type Contribution,
} from "./goals";
import { periodContaining } from "./period";

const TODAY = "2026-12-02";
const cs: Contribution[] = [
  "2026-09-20",
  "2026-10-05",
  "2026-10-20",
  "2026-11-05",
  "2026-11-20",
  "2026-12-01",
].map((date) => ({ date, amountCents: 50000 }));
const base = { targetCents: 1000000, targetDate: "2027-06-30", contributions: cs, today: TODAY };
const start = periodContaining("2026-09-20", "quincena");

describe("contributions", () => {
  it("average covers the 4 closed quincenas only", () => {
    expect(averageContributionCents(cs, TODAY)).toBe(50000);
  });
  it("contributedInPeriod", () => {
    expect(
      contributedInPeriod(cs, { type: "quincena", start: "2026-11-16", end: "2026-11-30" }),
    ).toBe(50000);
  });
});

describe("goalProjection", () => {
  it("late at current pace", () => {
    expect(goalProjection(base)).toEqual({
      status: "late",
      savedCents: 300000,
      remainingCents: 700000,
      perQuincenaCents: 50000,
      quincenasLeft: 14,
      projectedDate: "2027-07-15",
    });
  });
  it("on-time with extra", () => {
    expect(goalProjection({ ...base, extraPerQuincenaCents: 50000 })).toMatchObject({
      status: "on-time",
      quincenasLeft: 7,
      projectedDate: "2027-03-31",
    });
  });
  it("done", () => {
    expect(goalProjection({ ...base, targetCents: 300000 }).status).toBe("done");
    expect(goalProjection({ ...base, targetCents: 250000 })).toEqual({
      status: "done",
      savedCents: 300000,
      remainingCents: 0,
    });
  });
  it("late when the target date already passed", () => {
    expect(goalProjection({ ...base, targetDate: "2026-11-30" }).status).toBe("late");
  });
  it("no-recent, and extra-only projection", () => {
    const only = [{ date: "2026-09-20", amountCents: 50000 }];
    expect(goalProjection({ ...base, contributions: only }).status).toBe("no-recent");
    expect(
      goalProjection({ ...base, contributions: only, extraPerQuincenaCents: 50000 }),
    ).toMatchObject({
      quincenasLeft: 19,
    });
  });
  it("ignores future contributions", () => {
    const withFuture = [...cs, { date: "2026-12-10", amountCents: 99999 }];
    expect(goalProjection({ ...base, contributions: withFuture }).savedCents).toBe(300000);
  });
});

describe("goalHistory", () => {
  it("one point per quincena, cumulative", () => {
    const h = goalHistory(cs, TODAY);
    expect(h[0]?.label).toBe("Q2 SEP");
    expect(h.at(-1)?.label).toBe("Q1 DIC");
    expect(h.map((p) => p.cumulativeCents)).toEqual([
      50000, 100000, 150000, 200000, 250000, 300000,
    ]);
  });
  it("keeps the last max points", () => {
    expect(goalHistory(cs, TODAY, 3).map((p) => p.cumulativeCents)).toEqual([
      200000, 250000, 300000,
    ]);
  });
  it("empty", () => {
    expect(goalHistory([], TODAY)).toEqual([]);
  });
});

describe("goalChartGeometry", () => {
  const geo = (over: Partial<Parameters<typeof goalChartGeometry>[0]> = {}, extra = 0) => {
    const projection = goalProjection({ ...base, extraPerQuincenaCents: extra });
    return goalChartGeometry({
      history: goalHistory(cs, TODAY),
      projection,
      targetCents: 1000000,
      targetDate: "2027-06-30",
      startQuincena: start,
      today: TODAY,
      ...over,
    });
  };
  it("late projection", () => {
    const g = geo();
    expect(g.nowX).toBe(94);
    expect(g.hist.startsWith("0,111 ")).toBe(true);
    expect(g.proj).toBe("94,85 340,19");
    expect(g.area).toBe(`0,116 ${g.hist} 94,116`);
    expect(g.dot).toEqual({ x: 336, y: 15 });
    expect(g.startLabel).toBe("SEP 2026");
    expect(g.targetLabel).toBe("JUN 2027");
  });
  it("on-time projection with extra", () => {
    expect(geo({}, 50000).proj).toBe("94,85 227,14");
  });
  it("done has no projection", () => {
    const projection = goalProjection({ ...base, targetCents: 300000 });
    const g = geo({ projection, targetCents: 300000 });
    expect(g.proj).toBeNull();
    expect(g.dot).toBeNull();
  });
  it("past target date", () => {
    const g = geo({
      targetDate: "2026-11-30",
      projection: goalProjection({ ...base, targetDate: "2026-11-30" }),
    });
    expect(g.nowX).toBe(340);
    expect(g.proj).toBeNull();
  });
});

describe("goalStatusText", () => {
  it("late / on-time / extra", () => {
    expect(goalStatusText(goalProjection(base), "2027-06-30", 0)).toBe(
      "Al ritmo actual llegas en 7 meses, después de jun 2027.",
    );
    expect(
      goalStatusText(
        goalProjection({ ...base, extraPerQuincenaCents: 50000 }),
        "2027-06-30",
        50000,
      ),
    ).toBe("Llegas en 4 meses, a tiempo. Con +$500 extra por quincena.");
  });
  it("singular month", () => {
    const p = {
      status: "on-time",
      savedCents: 0,
      remainingCents: 1,
      perQuincenaCents: 1,
      quincenasLeft: 1,
      projectedDate: "2026-12-15",
    } as const;
    expect(goalStatusText(p, "2027-06-30", 0)).toBe("Llegas en 1 mes, a tiempo.");
  });
  it("done / no-recent", () => {
    expect(
      goalStatusText({ status: "done", savedCents: 1, remainingCents: 0 }, "2027-06-30", 0),
    ).toBe("¡Meta cumplida!");
    expect(
      goalStatusText({ status: "no-recent", savedCents: 1, remainingCents: 1 }, "2027-06-30", 0),
    ).toBe("Sin aportes recientes. Registra un aporte para ver cuándo llegas.");
  });
});

describe("goalPct", () => {
  it("floors", () => {
    expect(goalPct(299999, 1000000)).toBe(29);
  });
});

describe("contributionDateLabel", () => {
  it("día, mes corto y año", () => {
    expect(contributionDateLabel("2026-12-02")).toBe("2 dic 2026");
    expect(contributionDateLabel("2027-01-15")).toBe("15 ene 2027");
  });
});
