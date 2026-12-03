import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Category, Profile } from "./catalog";
import type { ContributionRow, Goal } from "./goals";

vi.mock("./transactions", () => ({ listTransactionRows: vi.fn() }));
vi.mock("./budgets", () => ({ listBudgets: vi.fn() }));
vi.mock("./catalog", () => ({ listCategories: vi.fn(), getProfile: vi.fn() }));
vi.mock("./goals", () => ({ listGoals: vi.fn(), listContributions: vi.fn() }));
vi.mock("./vales", () => ({ listVoucherCategoryIds: vi.fn() }));

const { listTransactionRows } = await import("./transactions");
const { listBudgets } = await import("./budgets");
const { listCategories, getProfile } = await import("./catalog");
const { listGoals, listContributions } = await import("./goals");
const { listVoucherCategoryIds } = await import("./vales");
const { budgetCellsView, getBudgetsView, getGoalsView, periodBudget } =
  await import("./metas-view");
const { periodToUtcRange } = await import("@/lib/domain/period");

const QUINCENA = { type: "quincena" as const, start: "2026-12-01", end: "2026-12-15" };
const MES = { type: "mes" as const, start: "2026-12-01", end: "2026-12-31" };
const TODAY = "2026-12-02";

function category(id: string, name: string, color: number, over: Partial<Category> = {}) {
  return {
    id,
    name,
    color_index: color,
    kind: "expense",
    archived: false,
    ...over,
  } as Category;
}

function tx(
  categoryId: string,
  amountCents: number,
  kind: "income" | "expense" = "expense",
  voucher = false,
) {
  return {
    id: `${categoryId}-${amountCents}`,
    kind,
    amountCents,
    occurredAt: "2026-12-01T18:00:00Z",
    note: null,
    source: "web" as const,
    categoryId,
    categoryName: categoryId,
    colorIndex: 0,
    accountName: "Débito",
    voucher,
  };
}

function setBudgetsData(opts: {
  budgets?: { categoryId: string; periodType: "quincena" | "mes"; limitCents: number }[];
  rows?: ReturnType<typeof tx>[];
  profileQuincenaCents?: number | null;
  voucherCategoryIds?: string[];
}) {
  vi.mocked(listCategories).mockResolvedValue([
    category("c1", "Comida", 0),
    category("c2", "Transporte", 1),
    category("c3", "Súper", 2),
    category("c9", "Viejo", 3, { archived: true }),
    category("i1", "Sueldo", 0, { kind: "income" }),
  ]);
  vi.mocked(listBudgets).mockResolvedValue(opts.budgets ?? []);
  vi.mocked(listTransactionRows).mockResolvedValue(opts.rows ?? []);
  vi.mocked(getProfile).mockResolvedValue({
    period_budget_cents: opts.profileQuincenaCents ?? null,
  } as Profile);
  vi.mocked(listVoucherCategoryIds).mockResolvedValue(new Set(opts.voucherCategoryIds ?? []));
}

beforeEach(() => vi.clearAllMocks());

describe("getBudgetsView", () => {
  const budgets = [
    { categoryId: "c1", periodType: "quincena" as const, limitCents: 100_000 },
    { categoryId: "c2", periodType: "mes" as const, limitCents: 100_000 },
    { categoryId: "c9", periodType: "quincena" as const, limitCents: 999_900 },
  ];
  const rows = [tx("c1", 90_000), tx("c2", 10_000), tx("c3", 5_000), tx("i1", 500_000, "income")];

  it("una sola lectura del periodo; filas, barra y hero con montos formateados", async () => {
    setBudgetsData({ budgets, rows });
    const view = await getBudgetsView(QUINCENA, TODAY, false);

    expect(listTransactionRows).toHaveBeenCalledTimes(1);
    expect(listTransactionRows).toHaveBeenCalledWith(periodToUtcRange(QUINCENA));
    expect(listCategories).toHaveBeenCalledWith({ includeArchived: true });

    expect(view.lines).toEqual([
      {
        categoryId: "c1",
        name: "Comida",
        colorIndex: 0,
        widthPct: 90,
        pctLabel: "90%",
        alert: "Quedan $100",
        tone: "warn",
        voucher: false,
      },
      {
        categoryId: "c2",
        name: "Transporte",
        colorIndex: 1,
        widthPct: 20,
        pctLabel: "20%",
        alert: null,
        tone: "ink",
        voucher: false,
      },
    ]);
    // El rubro archivado no suma: 1,000 + 500 (derivado de 1,000 al mes).
    expect(view.budget).toEqual({ cents: 150_000, source: "categories" });
    expect(view.hero).toEqual({
      leftLabel: "$450",
      totalLabel: "$1,500",
      usedPct: 70,
      negative: false,
      daysLeft: 14,
    });
    expect(view.stack).toEqual([
      { label: "Comida", colorIndex: 0, widthPct: 60 },
      { label: "Transporte", colorIndex: 1, widthPct: 6.7 },
      { label: "Sin presupuesto", colorIndex: null, widthPct: 3.3 },
    ]);
  });

  it("con vales: libres y luego VALES; hero y barra solo con lo libre", async () => {
    setBudgetsData({
      budgets: [
        { categoryId: "c1", periodType: "quincena", limitCents: 100_000 },
        { categoryId: "c2", periodType: "quincena", limitCents: 50_000 },
      ],
      rows: [tx("c1", 30_000, "expense", true), tx("c1", 15_000), tx("c2", 10_000)],
      voucherCategoryIds: ["c1"],
    });
    const view = await getBudgetsView(QUINCENA, TODAY, false);
    expect(view.lines.map((l) => [l.name, l.voucher, l.pctLabel])).toEqual([
      ["Transporte", false, "20%"],
      ["Comida", true, "30%"],
    ]);
    expect(view.budget).toEqual({ cents: 50_000, source: "categories" });
    expect(view.hero).toMatchObject({ leftLabel: "$250", totalLabel: "$500", usedPct: 50 });
    expect(view.stack.map((x) => x.label)).toEqual(["Transporte", "Sin presupuesto"]);
  });

  it("excedido: pct real, barra al 100% y Te quedan negativo", async () => {
    setBudgetsData({ budgets: [budgets[0]!], rows: [tx("c1", 130_000)] });
    const view = await getBudgetsView(QUINCENA, TODAY, false);
    expect(view.lines[0]).toMatchObject({
      widthPct: 100,
      pctLabel: "130%",
      alert: "Excedido por $300",
      tone: "warn",
    });
    expect(view.hero).toMatchObject({ leftLabel: "−$300", negative: true, usedPct: 130 });
  });

  it("modo privado: ningún monto sale sin ocultar", async () => {
    setBudgetsData({ budgets, rows });
    const view = await getBudgetsView(QUINCENA, TODAY, true);
    expect(view.hero.leftLabel).toBe("$■■■■");
    expect(view.hero.totalLabel).toBe("$■■■■");
    expect(view.lines[0]?.alert).toBe("Quedan $■■■■");
    expect(JSON.stringify({ lines: view.lines, hero: view.hero })).not.toMatch(/\$\d/);
  });

  it("sin presupuestos por rubro usa el del perfil (×2 en mes)", async () => {
    setBudgetsData({ rows: [tx("c1", 50_000)], profileQuincenaCents: 200_000 });
    const view = await getBudgetsView(MES, TODAY, false);
    expect(view.lines).toEqual([]);
    expect(view.budget).toEqual({ cents: 400_000, source: "profile" });
    expect(view.hero).toMatchObject({ leftLabel: "$3,500", totalLabel: "$4,000", usedPct: 12 });
    expect(view.stack).toEqual([{ label: "Sin presupuesto", colorIndex: null, widthPct: 12.5 }]);
  });

  it("sin presupuesto alguno: source none", async () => {
    setBudgetsData({ rows: [tx("c1", 50_000)] });
    const view = await getBudgetsView(QUINCENA, TODAY, false);
    expect(view.budget).toEqual({ cents: null, source: "none" });
  });
});

describe("periodBudget", () => {
  const categories = [
    category("c1", "Comida", 0),
    category("c2", "Transporte", 1),
    category("i1", "Sueldo", 0, { kind: "income" }),
  ];

  it("líneas con lo gastado por rubro; el presupuesto suma los rubros; todo gasto cuenta", () => {
    const result = periodBudget({
      rows: [tx("c1", 90_000), tx("c1", 5_000), tx("c3", 7_000), tx("i1", 500_000, "income")],
      budgets: [{ categoryId: "c1", periodType: "quincena", limitCents: 100_000 }],
      categories,
      profileQuincenaCents: 600_000,
      type: "quincena",
      voucherCategoryIds: new Set(),
    });
    expect(result.lines.map((l) => [l.name, l.spentCents, l.pct, l.status])).toEqual([
      ["Comida", 95_000, 95, "cerca"],
    ]);
    expect(result.budget).toEqual({ cents: 100_000, source: "categories" });
    expect(result.totalExpenseCents).toBe(102_000);
  });

  it("con varios rubros activos el presupuesto es la suma de sus límites, no el del perfil", () => {
    const result = periodBudget({
      rows: [],
      budgets: [
        { categoryId: "c1", periodType: "quincena", limitCents: 100_000 },
        { categoryId: "c2", periodType: "quincena", limitCents: 250_000 },
        { categoryId: "c2", periodType: "mes", limitCents: 900_000 },
      ],
      categories,
      profileQuincenaCents: 600_000,
      type: "quincena",
      voucherCategoryIds: new Set(),
    });
    expect(result.budget).toEqual({ cents: 350_000, source: "categories" });
  });

  it("sin presupuestos por rubro: el del perfil", () => {
    const result = periodBudget({
      rows: [],
      budgets: [],
      categories,
      profileQuincenaCents: 600_000,
      type: "mes",
      voucherCategoryIds: new Set(),
    });
    expect(result.budget).toEqual({ cents: 1_200_000, source: "profile" });
  });

  describe("con vales (Comida es rubro de vales)", () => {
    const vcats = [
      category("c1", "Comida", 0),
      category("c2", "Transporte", 1),
      category("i1", "Sueldo", 0, { kind: "income" }),
    ];
    const vbudgets = [
      { categoryId: "c1", periodType: "quincena" as const, limitCents: 100_000 },
      { categoryId: "c2", periodType: "quincena" as const, limitCents: 50_000 },
    ];
    const vrows = [
      tx("c1", 30_000, "expense", true),
      tx("c1", 15_000),
      tx("c2", 10_000),
      tx("i1", 200_000, "income", true),
    ];
    const run = (over: Partial<Parameters<typeof periodBudget>[0]> = {}) =>
      periodBudget({
        rows: vrows,
        budgets: vbudgets,
        categories: vcats,
        profileQuincenaCents: null,
        type: "quincena",
        voucherCategoryIds: new Set(["c1"]),
        ...over,
      });

    it("libres solo Transporte; Comida va a valesLines con lo gastado en Vales", () => {
      const r = run();
      expect(r.lines.map((l) => [l.name, l.limitCents, l.spentCents, l.voucher])).toEqual([
        ["Transporte", 50_000, 10_000, false],
      ]);
      expect(r.valesLines.map((l) => [l.name, l.limitCents, l.spentCents, l.voucher])).toEqual([
        ["Comida", 100_000, 30_000, true],
      ]);
      expect(r.budget).toEqual({ cents: 50_000, source: "categories" });
      expect(r.totalExpenseCents).toBe(25_000);
    });

    it("sin presupuestos libres el presupuesto es el del perfil o ninguno", () => {
      const only = [vbudgets[0]!];
      expect(run({ budgets: only }).budget).toEqual({ cents: null, source: "none" });
      expect(run({ budgets: only, profileQuincenaCents: 600_000 }).budget).toEqual({
        cents: 600_000,
        source: "profile",
      });
    });

    it("sin rubros de vales (cuenta archivada) Comida vuelve a las líneas libres", () => {
      const r = run({ voucherCategoryIds: new Set() });
      expect(r.valesLines).toEqual([]);
      expect(r.lines.map((l) => [l.name, l.spentCents])).toContainEqual(["Comida", 15_000]);
      expect(r.budget).toEqual({ cents: 150_000, source: "categories" });
    });
  });
});

describe("budgetCellsView", () => {
  const line = (name: string, pct: number, status: "ok" | "cerca" | "excedido") => ({
    categoryId: name,
    name,
    colorIndex: 1,
    limitCents: 100,
    spentCents: pct,
    pct,
    status,
    derived: false,
    voucher: false,
  });

  it("las 5 de mayor %, en ese orden; more = las demás", () => {
    const lines = [
      line("A", 104, "excedido"),
      line("B", 82, "cerca"),
      line("C", 45, "ok"),
      line("D", 30, "ok"),
      line("E", 20, "ok"),
      line("F", 10, "ok"),
      line("G", 0, "ok"),
    ];
    const view = budgetCellsView(lines);
    expect(view.more).toBe(2);
    expect(view.rows).toEqual([
      {
        name: "A",
        colorIndex: 1,
        cells: 10,
        label: "104% · excedido",
        alert: true,
        voucher: false,
      },
      { name: "B", colorIndex: 1, cells: 8, label: "82% · cerca", alert: true, voucher: false },
      { name: "C", colorIndex: 1, cells: 5, label: "45%", alert: false, voucher: false },
      { name: "D", colorIndex: 1, cells: 3, label: "30%", alert: false, voucher: false },
      { name: "E", colorIndex: 1, cells: 2, label: "20%", alert: false, voucher: false },
    ]);
  });

  it("una línea de vales lleva voucher: true (etiqueta VALES)", () => {
    const view = budgetCellsView([{ ...line("Comida", 30, "ok"), voucher: true }]);
    expect(view.rows[0]).toMatchObject({ name: "Comida", voucher: true });
  });

  it("sin líneas: vacío y more 0", () => {
    expect(budgetCellsView([])).toEqual({ rows: [], more: 0 });
  });
});

describe("getGoalsView", () => {
  const goal = (over: Partial<Goal>): Goal => ({
    id: "g1",
    name: "Viaje",
    targetCents: 1_000_000,
    targetDate: "2027-12-31",
    archived: false,
    createdOn: "2026-09-01",
    ...over,
  });
  const contribution = (goalId: string, date: string, amountCents: number): ContributionRow => ({
    id: `${goalId}-${date}`,
    goalId,
    date,
    amountCents,
  });

  it("solo metas activas, con sus 3 escenarios, total y archivadas", async () => {
    vi.mocked(listGoals).mockResolvedValue([
      goal({}),
      goal({ id: "g2", name: "Archivada", archived: true }),
    ]);
    // 4 quincenas cerradas con $500 c/u (promedio $500) + un aporte de hoy.
    vi.mocked(listContributions).mockResolvedValue([
      contribution("g1", "2026-10-02", 50_000),
      contribution("g1", "2026-10-17", 50_000),
      contribution("g1", "2026-11-02", 50_000),
      contribution("g1", "2026-11-17", 50_000),
      contribution("g1", "2026-12-02", 100_000),
    ]);
    const view = await getGoalsView(TODAY, false);

    expect(listGoals).toHaveBeenCalledWith({ includeArchived: true });
    expect(listContributions).toHaveBeenCalledWith({ goalIds: ["g1"] });
    expect(view.archivedCount).toBe(1);
    expect(view.totalLabel).toBe("$3,000");
    expect(view.goals).toHaveLength(1);
    const g = view.goals[0]!;
    expect(g).toMatchObject({ id: "g1", name: "Viaje", pctLabel: "30%" });
    expect(Object.keys(g.scenarios).sort()).toEqual(["0", "100000", "50000"]);
    // Falta $7,000: 14 quincenas a $500 → jul 2027 (a tiempo para dic 2027).
    expect(g.scenarios["0"]).toMatchObject({
      tone: "up",
      text: "Llegas en 7 meses, a tiempo.",
      ariaLabel: "Viaje: 30% ahorrado; proyección antes de la fecha meta",
    });
    expect(g.scenarios["100000"].text).toBe(
      "Llegas en 3 meses, a tiempo. Con +$1,000 extra por quincena.",
    );
    // Ruling 2: arranca en la quincena de creación (sep) aunque el primer aporte sea de oct.
    expect(g.scenarios["0"].geometry.startLabel).toBe("SEP 2026");
    expect(g.scenarios["0"].geometry.targetLabel).toBe("DIC 2027");
    // El cliente solo recibe texto y coordenadas.
    expect(JSON.stringify(view.goals)).not.toMatch(/Cents/);
  });

  it("un aporte anterior a la creación mueve el inicio de la gráfica", async () => {
    vi.mocked(listGoals).mockResolvedValue([goal({ createdOn: "2026-11-20" })]);
    vi.mocked(listContributions).mockResolvedValue([contribution("g1", "2026-08-20", 50_000)]);
    const view = await getGoalsView(TODAY, false);
    expect(view.goals[0]?.scenarios["0"].geometry.startLabel).toBe("AGO 2026");
  });

  it("tarde: tono warn y aria después de la fecha meta", async () => {
    vi.mocked(listGoals).mockResolvedValue([goal({ targetDate: "2027-01-31" })]);
    vi.mocked(listContributions).mockResolvedValue([contribution("g1", "2026-11-17", 50_000)]);
    const view = await getGoalsView(TODAY, false);
    expect(view.goals[0]?.scenarios["0"]).toMatchObject({
      tone: "warn",
      ariaLabel: "Viaje: 5% ahorrado; proyección después de la fecha meta",
    });
  });

  it("sin aportes: sin proyección; modo privado oculta el total", async () => {
    vi.mocked(listGoals).mockResolvedValue([goal({})]);
    vi.mocked(listContributions).mockResolvedValue([]);
    const view = await getGoalsView(TODAY, true);
    expect(view.totalLabel).toBe("$■■■■");
    expect(view.archivedCount).toBe(0);
    expect(view.goals[0]?.pctLabel).toBe("0%");
    expect(view.goals[0]?.scenarios["0"]).toMatchObject({
      tone: "up",
      text: "Sin aportes recientes. Registra un aporte para ver cuándo llegas.",
      ariaLabel: "Viaje: 0% ahorrado; sin proyección",
    });
    expect(view.goals[0]?.scenarios["0"].geometry.proj).toBeNull();
  });
});
