import { describe, expect, it } from "vitest";
import { budgetLines } from "@/lib/domain/budgets";
import type { TxRow } from "@/lib/domain/transactions";
import { valesView } from "./vales-view";

const cats = [
  { id: "a", name: "Súper", colorIndex: 0 },
  { id: "b", name: "Comida", colorIndex: 1 },
  { id: "c", name: "Antojos", colorIndex: 2 },
];
const row = (categoryId: string, amountCents: number, voucher: boolean): TxRow => ({
  id: `${categoryId}${amountCents}${voucher}`,
  kind: "expense",
  amountCents,
  occurredAt: "2026-12-02T18:00:00Z",
  note: null,
  source: "web",
  categoryId,
  categoryName: "",
  colorIndex: 0,
  accountName: "",
  voucher,
});
const valesLines = budgetLines({
  rows: [{ categoryId: "a", periodType: "quincena", limitCents: 100_000 }],
  categories: [{ ...cats[0]!, archived: false }],
  spentByCategory: new Map([["a", 90_000]]),
  type: "quincena",
  voucher: true,
});

describe("valesView", () => {
  const input = {
    balanceCents: 250_000,
    categories: cats,
    valesLines,
    rows: [row("b", 5_000, true), row("b", 7_000, true), row("b", 99_000, false)],
    hidden: false,
  };

  it("presupuestados primero con límite y celdas; el resto por nombre con solo lo gastado en vales", () => {
    const v = valesView(input);
    expect(v.balanceLabel).toBe("$2,500");
    expect(v.rows).toEqual([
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
    expect(JSON.stringify(v)).not.toMatch(/\d{2,}/);
    expect(v.balanceLabel).toBe("$■■■■");
  });
});
