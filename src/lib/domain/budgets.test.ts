import { describe, expect, it } from "vitest";
import {
  budgetAlert,
  budgetCells,
  budgetLabel,
  budgetLines,
  budgetStack,
  effectiveLimits,
  paraMetasCents,
  resolvePeriodBudget,
  type BudgetCategory,
  type BudgetRow,
} from "./budgets";

const rows: BudgetRow[] = [
  { categoryId: "c1", periodType: "quincena", limitCents: 300000 },
  { categoryId: "c2", periodType: "mes", limitCents: 120000 },
  { categoryId: "c3", periodType: "quincena", limitCents: 200000 },
  { categoryId: "c3", periodType: "mes", limitCents: 500000 },
  { categoryId: "c6", periodType: "quincena", limitCents: 100000 },
];
const categories: BudgetCategory[] = [
  { id: "c1", name: "Comida", colorIndex: 0, archived: false },
  { id: "c2", name: "Transporte", colorIndex: 1, archived: false },
  { id: "c3", name: "Súper", colorIndex: 2, archived: false },
  { id: "c6", name: "Salud", colorIndex: 3, archived: true },
];
const spent = new Map([
  ["c1", 312000],
  ["c2", 49200],
  ["c3", 90000],
  ["c6", 5000],
]);
const lines = () => budgetLines({ rows, categories, spentByCategory: spent, type: "quincena" });

describe("effectiveLimits", () => {
  it("derives quincena from month and keeps own limits", () => {
    const m = effectiveLimits(rows, "quincena");
    expect(m.get("c1")).toEqual({ limitCents: 300000, derived: false });
    expect(m.get("c2")).toEqual({ limitCents: 60000, derived: true });
    expect(m.get("c3")).toEqual({ limitCents: 200000, derived: false });
  });
  it("derives month from quincena; own month limit wins", () => {
    const m = effectiveLimits(rows, "mes");
    expect(m.get("c1")).toEqual({ limitCents: 600000, derived: true });
    expect(m.get("c2")).toEqual({ limitCents: 120000, derived: false });
    expect(m.get("c3")).toEqual({ limitCents: 500000, derived: false });
  });
  it("floors odd month limits", () => {
    const m = effectiveLimits(
      [{ categoryId: "x", periodType: "mes", limitCents: 120001 }],
      "quincena",
    );
    expect(m.get("x")?.limitCents).toBe(60000);
  });
});

describe("budgetLines", () => {
  it("orders by pct desc, skips archived", () => {
    const l = lines();
    expect(l.map((x) => [x.name, x.pct, x.status])).toEqual([
      ["Comida", 104, "excedido"],
      ["Transporte", 82, "cerca"],
      ["Súper", 45, "ok"],
    ]);
  });
  it("breaks ties by name", () => {
    const l = budgetLines({
      rows: [
        { categoryId: "a", periodType: "quincena", limitCents: 1000 },
        { categoryId: "b", periodType: "quincena", limitCents: 1000 },
      ],
      categories: [
        { id: "b", name: "Beta", colorIndex: 0, archived: false },
        { id: "a", name: "Alfa", colorIndex: 1, archived: false },
      ],
      spentByCategory: new Map(),
      type: "quincena",
    });
    expect(l.map((x) => x.name)).toEqual(["Alfa", "Beta"]);
  });
  it("exact limit is cerca, one cent over is excedido", () => {
    const mk = (s: number) =>
      budgetLines({
        rows: [{ categoryId: "a", periodType: "quincena", limitCents: 60000 }],
        categories: [{ id: "a", name: "A", colorIndex: 0, archived: false }],
        spentByCategory: new Map([["a", s]]),
        type: "quincena",
      })[0]!;
    expect(budgetLabel(mk(60000))).toBe("100% · cerca");
    expect(budgetLabel(mk(60001))).toBe("100% · excedido");
  });
  it("ignores categories without a limit", () => {
    const l = budgetLines({
      rows: [],
      categories,
      spentByCategory: spent,
      type: "quincena",
    });
    expect(l).toEqual([]);
  });
});

describe("labels", () => {
  it("budgetLabel", () => {
    const l = lines();
    expect(l.map(budgetLabel)).toEqual(["104% · excedido", "82% · cerca", "45%"]);
  });
  it("budgetAlert", () => {
    const [a, b, c] = lines();
    expect(budgetAlert(a!, false)).toBe("Excedido por $120");
    expect(budgetAlert(b!, false)).toBe("Quedan $108");
    expect(budgetAlert(c!, false)).toBeNull();
    expect(budgetAlert(a!, true)).toBe("Excedido por $■■■■");
  });
  it("budgetCells", () => {
    expect([104, 82, 45, 5, 4].map(budgetCells)).toEqual([10, 8, 5, 1, 0]);
  });
});

describe("resolvePeriodBudget", () => {
  it("sums category limits", () => {
    expect(
      resolvePeriodBudget({ lines: lines(), profileQuincenaCents: 600000, type: "quincena" }),
    ).toEqual({
      cents: 560000,
      source: "categories",
    });
  });
  it("falls back to the profile", () => {
    expect(
      resolvePeriodBudget({ lines: [], profileQuincenaCents: 600000, type: "quincena" }),
    ).toEqual({
      cents: 600000,
      source: "profile",
    });
    expect(
      resolvePeriodBudget({ lines: [], profileQuincenaCents: 600000, type: "mes" }).cents,
    ).toBe(1200000);
  });
  it("none", () => {
    expect(resolvePeriodBudget({ lines: [], profileQuincenaCents: null, type: "mes" })).toEqual({
      cents: null,
      source: "none",
    });
  });
});

describe("budgetStack", () => {
  it("builds segments including Sin presupuesto", () => {
    const s = budgetStack({ lines: lines(), totalExpenseCents: 500000, budgetCents: 560000 });
    expect(s.segments.map((x) => x.widthPct)).toEqual([55.7, 8.8, 16.1, 8.7]);
    expect(s.segments[3]).toEqual({ label: "Sin presupuesto", colorIndex: null, widthPct: 8.7 });
    expect(s.remainingCents).toBe(60000);
    expect(s.usedPct).toBe(89);
  });
  it("overspend uses expense as base", () => {
    const l = budgetLines({
      rows: [{ categoryId: "c1", periodType: "quincena", limitCents: 100000 }],
      categories,
      spentByCategory: new Map([["c1", 100000]]),
      type: "quincena",
    });
    const s = budgetStack({ lines: l, totalExpenseCents: 150000, budgetCents: 100000 });
    expect(s.remainingCents).toBe(-50000);
    expect(s.usedPct).toBe(150);
    expect(s.segments.reduce((a, x) => a + x.widthPct, 0)).toBeCloseTo(100, 5);
  });
  it("zero budget yields 0 usedPct", () => {
    expect(budgetStack({ lines: [], totalExpenseCents: 0, budgetCents: 0 }).usedPct).toBe(0);
  });
});

describe("paraMetasCents", () => {
  it("income - expense - contributed", () => {
    expect(paraMetasCents(1850000, 984000, 300000)).toBe(566000);
    expect(paraMetasCents(500000, 450000, 100000)).toBe(-50000);
  });
});
