import { describe, expect, it } from "vitest";
import { budgetInputSchema } from "./budget";

const categoryId = "6f1b6c1e-0b0a-4f55-9a43-0d2f6f3a1a11";
const ERR = "Escribe un monto mayor a $0 y hasta $1,000,000.";

function parse(amount: string) {
  return budgetInputSchema.safeParse({ categoryId, periodType: "quincena", amount });
}

describe("budgetInputSchema", () => {
  it("acepta un monto válido", () => {
    const r = parse("1,500.50");
    expect(r.success && r.data.cents).toBe(150050);
  });
  it("vacío quita el límite", () => {
    const r = parse("  ");
    expect(r.success && r.data.cents).toBeNull();
  });
  it("0 es inválido con el mensaje exacto", () => {
    const r = parse("0");
    expect(!r.success && r.error.issues[0]?.message).toBe(ERR);
  });
  it("1,000,000.01 supera el tope", () => {
    const r = parse("1,000,000.01");
    expect(!r.success && r.error.issues[0]?.message).toBe(ERR);
  });
  it("1,000,000 es el máximo", () => {
    const r = parse("1,000,000");
    expect(r.success && r.data.cents).toBe(100_000_000);
  });
  it("rechaza periodo y rubro inválidos", () => {
    expect(
      budgetInputSchema.safeParse({ categoryId: "x", periodType: "mes", amount: "1" }).success,
    ).toBe(false);
    expect(
      budgetInputSchema.safeParse({ categoryId, periodType: "año", amount: "1" }).success,
    ).toBe(false);
  });
});
