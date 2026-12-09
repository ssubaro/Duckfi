import { describe, expect, it } from "vitest";
import {
  dayTitle,
  filterTransactions,
  freeRows,
  groupByLocalDay,
  totals,
  type TxRow,
} from "./transactions";

function row(over: Partial<TxRow> & { id: string }): TxRow {
  return {
    kind: "expense",
    amountCents: 1000,
    occurredAt: "2026-12-14T18:00:00Z",
    note: null,
    source: "web",
    categoryId: "00000000-0000-0000-0000-00000000c001",
    categoryName: "Comida",
    colorIndex: 0,
    accountName: "Débito",
    voucher: false,
    ...over,
  };
}

describe("groupByLocalDay", () => {
  it("agrupa por día de la Ciudad de México, no por UTC", () => {
    const groups = groupByLocalDay([row({ id: "a", occurredAt: "2027-01-01T05:30:00Z" })]);
    expect(groups.map((g) => g.date)).toEqual(["2026-12-31"]);
  });

  it("ordena días y filas de más reciente a más antigua", () => {
    const groups = groupByLocalDay([
      row({ id: "a", occurredAt: "2026-12-13T18:00:00Z" }),
      row({ id: "b", occurredAt: "2026-12-14T16:00:00Z" }),
      row({ id: "c", occurredAt: "2026-12-14T20:00:00Z" }),
    ]);
    expect(groups.map((g) => g.date)).toEqual(["2026-12-14", "2026-12-13"]);
    expect(groups[0]?.rows.map((r) => r.id)).toEqual(["c", "b"]);
  });

  it("sin filas no hay grupos", () => {
    expect(groupByLocalDay([])).toEqual([]);
  });
});

describe("filterTransactions", () => {
  const rows = [
    row({ id: "cafe", note: "Café", categoryName: "Comida", source: "api" }),
    row({ id: "sueldo", kind: "income", note: null, categoryName: "Nómina" }),
    row({ id: "metro", note: "Metro", categoryName: "Transporte" }),
  ];

  it("busca en nota sin distinguir mayúsculas ni acentos", () => {
    expect(filterTransactions(rows, "todos", "CAFE").map((r) => r.id)).toEqual(["cafe"]);
  });

  it("busca también en el rubro", () => {
    expect(filterTransactions(rows, "todos", "nomina").map((r) => r.id)).toEqual(["sueldo"]);
  });

  it("gastos e ingresos filtran por tipo", () => {
    expect(filterTransactions(rows, "gastos", "").map((r) => r.id)).toEqual(["cafe", "metro"]);
    expect(filterTransactions(rows, "ingresos", "").map((r) => r.id)).toEqual(["sueldo"]);
  });

  it("iphone deja solo los capturados por la API", () => {
    expect(filterTransactions(rows, "iphone", "").map((r) => r.id)).toEqual(["cafe"]);
  });

  it("iphone no devuelve filas anotadas solas (scheduled)", () => {
    const withAuto = [...rows, row({ id: "netflix", source: "scheduled" })];
    expect(filterTransactions(withAuto, "iphone", "").map((r) => r.id)).toEqual(["cafe"]);
    expect(filterTransactions(withAuto, "todos", "").map((r) => r.id)).toContain("netflix");
  });

  it("combina filtro y búsqueda", () => {
    expect(filterTransactions(rows, "gastos", "metro").map((r) => r.id)).toEqual(["metro"]);
    expect(filterTransactions(rows, "ingresos", "metro")).toEqual([]);
  });
});

describe("totals", () => {
  it("suma ingresos y gastos por separado", () => {
    expect(
      totals([
        row({ id: "a", kind: "income", amountCents: 500000 }),
        row({ id: "b", amountCents: 12050 }),
        row({ id: "c", amountCents: 50 }),
      ]),
    ).toEqual({ incomeCents: 500000, expenseCents: 12100 });
  });

  it("trata scheduled igual que web", () => {
    expect(
      totals([
        row({ id: "a", kind: "income", amountCents: 1000, source: "scheduled" }),
        row({ id: "b", amountCents: 300, source: "scheduled" }),
      ]),
    ).toEqual({ incomeCents: 1000, expenseCents: 300 });
    expect(freeRows([row({ id: "a", source: "scheduled" })]).map((r) => r.id)).toEqual(["a"]);
  });
});

describe("freeRows", () => {
  it("quita solo las filas de vales", () => {
    const rows = [
      row({ id: "a" }),
      row({ id: "b", voucher: true, accountName: "Vales" }),
      row({ id: "c" }),
    ];
    expect(freeRows(rows).map((r) => r.id)).toEqual(["a", "c"]);
  });
});

describe("dayTitle", () => {
  it("usa día de la semana y mes en minúsculas sin acentos", () => {
    expect(dayTitle("2026-12-14")).toBe("lun_14_dic");
    expect(dayTitle("2026-11-28")).toBe("sab_28_nov");
    expect(dayTitle("2026-11-29")).toBe("dom_29_nov");
    expect(dayTitle("2026-12-02")).toBe("mie_2_dic");
  });
});
