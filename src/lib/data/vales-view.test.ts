import { describe, expect, it } from "vitest";
import { valesView } from "./vales-view";

const cats = [
  { id: "a", name: "Súper", colorIndex: 0 },
  { id: "b", name: "Comida", colorIndex: 1 },
  { id: "c", name: "Antojos", colorIndex: 2 },
];

describe("valesView", () => {
  const input = {
    monthlyCents: 150_000,
    spentCents: 30_000,
    nextRenewal: "2026-12-28",
    categories: cats,
    // Súper: límite quincenal 50,000 (mes derivado = 100,000).
    budgets: [{ categoryId: "a", periodType: "quincena" as const, limitCents: 50_000 }],
    spentByCategory: new Map([
      ["a", 90_000],
      ["b", 12_000],
    ]),
    hidden: false,
  };

  it("Te quedan restante de mensual, tono ink y texto de renovación", () => {
    const v = valesView(input);
    expect(v.remainingLabel).toBe("$1,200 de $1,500");
    expect(v.tone).toBe("ink");
    expect(v.renewalText).toBe("Se renuevan el 28 dic");
  });

  it("si lo gastado pasa del mensual, restante negativo y tono warn", () => {
    const v = valesView({ ...input, spentCents: 170_000 });
    expect(v.remainingLabel).toBe("−$200 de $1,500");
    expect(v.tone).toBe("warn");
  });

  it("con mensual 0 y gasto, restante negativo y tono warn", () => {
    const v = valesView({ ...input, monthlyCents: 0 });
    expect(v.remainingLabel).toBe("−$300 de $0");
    expect(v.tone).toBe("warn");
  });

  it("presupuestados primero (límite mes efectivo y celdas); el resto por nombre con lo gastado", () => {
    expect(valesView(input).rows).toEqual([
      {
        categoryId: "a",
        name: "Súper",
        colorIndex: 0,
        spentLabel: "$900",
        limitLabel: "$1,000",
        cells: 9,
        alert: true,
      },
      {
        categoryId: "c",
        name: "Antojos",
        colorIndex: 2,
        spentLabel: "$0",
        limitLabel: null,
        cells: null,
        alert: false,
      },
      {
        categoryId: "b",
        name: "Comida",
        colorIndex: 1,
        spentLabel: "$120",
        limitLabel: null,
        cells: null,
        alert: false,
      },
    ]);
  });

  it("en privado todos los montos salen enmascarados", () => {
    const v = valesView({ ...input, hidden: true });
    expect(v.remainingLabel).toBe("$■■■■ de $■■■■");
    expect(JSON.stringify(v.rows)).not.toMatch(/\$\d/);
  });
});
