import { describe, expect, it } from "vitest";
import {
  availableTodayCents,
  categoryBreakdown,
  daysRemaining,
  maskChartAmounts,
  monthlyTrend,
  percentChange,
  periodBudgetCents,
  quincenaSavings,
  savingsRate,
} from "./dashboard";
import { periodContaining } from "./period";
import type { TxRow } from "./transactions";

let n = 0;
const tx = (over: Partial<TxRow>): TxRow => ({
  id: String(n++),
  kind: "expense",
  amountCents: 100,
  occurredAt: "2026-11-10T18:00:00Z",
  note: null,
  source: "web",
  categoryId: "00000000-0000-0000-0000-00000000c001",
  categoryName: "Comida",
  colorIndex: 0,
  accountName: "Banco Ejemplo",
  voucher: false,
  ...over,
});
const exp = (name: string, colorIndex: number, amountCents: number, at?: string) =>
  tx({ categoryName: name, colorIndex, amountCents, ...(at ? { occurredAt: at } : {}) });

describe("budget and days", () => {
  it("doubles for month, keeps quincena, passes null", () => {
    expect(periodBudgetCents(600000, "mes")).toBe(1200000);
    expect(periodBudgetCents(600000, "quincena")).toBe(600000);
    expect(periodBudgetCents(null, "mes")).toBeNull();
  });
  it("counts days remaining inclusive, min 1", () => {
    const q = { type: "quincena", start: "2026-11-16", end: "2026-11-30" } as const;
    expect(daysRemaining(q, "2026-11-20")).toBe(11);
    expect(daysRemaining(q, "2026-11-30")).toBe(1);
    expect(daysRemaining(q, "2026-12-05")).toBe(1);
  });
});

describe("availableTodayCents", () => {
  it("divides the remainder by days left", () => {
    expect(
      availableTodayCents({
        budgetCents: 600000,
        spentCents: 146800,
        committedCents: 0,
        daysLeft: 11,
      }),
    ).toBe(41200);
    expect(
      availableTodayCents({
        budgetCents: 600000,
        spentCents: 700000,
        committedCents: 0,
        daysLeft: 1,
      }),
    ).toBe(-100000);
  });
});

describe("savingsRate / percentChange", () => {
  it("computes rate", () => {
    expect(savingsRate(1850000, 984000)).toBe(47);
    expect(savingsRate(0, 500)).toBeNull();
  });
  it("computes change", () => {
    expect(percentChange(984000, 902700)).toBe(9);
    expect(percentChange(5, 0)).toBeNull();
  });
});

describe("categoryBreakdown", () => {
  it("keeps top 4, groups the rest as Otros, ignores income", () => {
    const rows = [
      exp("A", 0, 34),
      exp("B", 1, 22),
      exp("C", 2, 18),
      exp("D", 3, 14),
      exp("E", 5, 7),
      exp("F", 6, 5),
      tx({ kind: "income", amountCents: 9999, categoryName: "Nómina" }),
    ];
    const out = categoryBreakdown(rows);
    expect(out).toHaveLength(5);
    expect(out.map((c) => c.name)).toEqual(["A", "B", "C", "D", "Otros"]);
    expect(out[4]).toMatchObject({ colorIndex: 4, cents: 12, pct: 12 });
    expect(out.reduce((s, c) => s + c.pct, 0)).toBe(100);
  });
  it("uses largest remainder", () => {
    const out = categoryBreakdown([exp("A", 0, 1), exp("B", 1, 1), exp("C", 2, 1)]);
    expect(out.map((c) => c.pct)).toEqual([34, 33, 33]);
  });
  it("merges rows of one category and returns [] without expenses", () => {
    expect(categoryBreakdown([exp("A", 0, 5), exp("A", 0, 5)])).toEqual([
      { name: "A", colorIndex: 0, cents: 10, pct: 100 },
    ]);
    expect(categoryBreakdown([tx({ kind: "income" })])).toEqual([]);
  });
});

describe("monthlyTrend", () => {
  const nov = periodContaining("2026-11-15", "mes");
  it("groups by Mexico City date and zero-fills", () => {
    const out = monthlyTrend([exp("A", 0, 500, "2026-10-31T23:30:00-06:00")], nov);
    expect(out).toHaveLength(6);
    expect(out[0]).toEqual({ label: "JUN", incomeCents: 0, expenseCents: 0 });
    expect(out[5]?.label).toBe("NOV");
    expect(out.find((m) => m.label === "OCT")?.expenseCents).toBe(500);
    expect(out.find((m) => m.label === "NOV")?.expenseCents).toBe(0);
  });
});

describe("quincenaSavings", () => {
  it("returns 8 labelled entries with null for no income", () => {
    const q = periodContaining("2026-11-20", "quincena");
    const rows = [
      tx({ kind: "income", amountCents: 1000, occurredAt: "2026-11-20T18:00:00Z" }),
      exp("A", 0, 250, "2026-11-21T18:00:00Z"),
    ];
    const out = quincenaSavings(rows, q);
    expect(out).toHaveLength(8);
    expect(out[0]?.label).toBe("Q1 AGO");
    expect(out[7]?.label).toBe("Q2 NOV");
    expect(out[7]?.rate).toBe(75);
    expect(out[6]?.rate).toBeNull();
  });
});

describe("maskChartAmounts", () => {
  const breakdown = [
    { name: "Comida", colorIndex: 0, cents: 300000, pct: 75 },
    { name: "Otros", colorIndex: 4, cents: 100000, pct: 25 },
  ];
  const trend = [
    { label: "OCT", incomeCents: 2900000, expenseCents: 2000000 },
    { label: "NOV", incomeCents: 2900000, expenseCents: 2200000 },
  ];

  it("quita los centavos de los rubros y deja los porcentajes", () => {
    const masked = maskChartAmounts({ breakdown, trend });
    expect(masked.breakdown).toEqual([
      { name: "Comida", colorIndex: 0, cents: 0, pct: 75 },
      { name: "Otros", colorIndex: 4, cents: 0, pct: 25 },
    ]);
  });

  it("escala la tendencia: conserva la forma y las variaciones, no los montos", () => {
    const masked = maskChartAmounts({ breakdown, trend });
    expect(masked.trend).toEqual([
      { label: "OCT", incomeCents: 1_000_000, expenseCents: 689_655 },
      { label: "NOV", incomeCents: 1_000_000, expenseCents: 758_621 },
    ]);
    const change = (t: typeof trend) =>
      percentChange(t[1]?.expenseCents ?? 0, t[0]?.expenseCents ?? 0);
    expect(change(masked.trend)).toBe(change(trend));
  });

  it("sin movimientos deja la tendencia en cero", () => {
    const empty = [{ label: "NOV", incomeCents: 0, expenseCents: 0 }];
    expect(maskChartAmounts({ breakdown: [], trend: empty }).trend).toEqual(empty);
  });
});
