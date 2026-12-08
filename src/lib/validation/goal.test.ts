import { describe, expect, it } from "vitest";
import { contributionInputSchema, goalInputSchema } from "./goal";

const goalId = "6f1b6c1e-0b0a-4f55-9a43-0d2f6f3a1a11";

function goal(over: Record<string, string>) {
  return goalInputSchema.safeParse({
    name: "Viaje",
    target: "20,000",
    targetDate: "2027-06-30",
    ...over,
  });
}

describe("goalInputSchema", () => {
  it("acepta una meta válida y recorta el nombre", () => {
    const r = goal({ name: "  Viaje  " });
    expect(r.success && r.data).toEqual({
      name: "Viaje",
      targetCents: 2_000_000,
      targetDate: "2027-06-30",
    });
  });
  it("nombre en blanco es inválido", () => {
    const r = goal({ name: "  " });
    expect(!r.success && r.error.issues[0]?.message).toBe("Escribe un nombre de 1 a 40 caracteres");
  });
  it("nombre de más de 40 caracteres es inválido", () => {
    expect(goal({ name: "x".repeat(41) }).success).toBe(false);
  });
  it("meta 0 o por encima de $10,000,000 es inválida", () => {
    const msg = "Escribe una meta mayor a $0 y hasta $10,000,000.";
    for (const target of ["0", "", "10,000,000.01", "abc"]) {
      const r = goal({ target });
      expect(!r.success && r.error.issues[0]?.message).toBe(msg);
    }
    expect(goal({ target: "10,000,000" }).success).toBe(true);
  });
  it("fecha imposible es inválida", () => {
    expect(goal({ targetDate: "2027-02-30" }).success).toBe(false);
    expect(goal({ targetDate: "27-02-10" }).success).toBe(false);
  });
  it("con keepTarget y la meta vacía conserva la guardada (modo privado)", () => {
    const r = goalInputSchema.safeParse({
      name: "Viaje",
      target: "",
      targetDate: "2027-06-30",
      keepTarget: true,
    });
    expect(r.success && r.data).toEqual({
      name: "Viaje",
      targetCents: undefined,
      targetDate: "2027-06-30",
    });
  });
  it("con keepTarget y una meta escrita, usa esa meta", () => {
    const r = goalInputSchema.safeParse({
      name: "Viaje",
      target: "500",
      targetDate: "2027-06-30",
      keepTarget: true,
    });
    expect(r.success && r.data.targetCents).toBe(50000);
  });
  it("acepta una fecha pasada", () => {
    expect(goal({ targetDate: "2020-01-15" }).success).toBe(true);
  });
});

describe("contributionInputSchema", () => {
  it("acepta un aporte válido", () => {
    const r = contributionInputSchema.safeParse({ goalId, amount: "500", date: "2026-12-01" });
    expect(r.success && r.data).toEqual({ goalId, amountCents: 50000, date: "2026-12-01" });
  });
  it("rechaza monto 0, fecha inválida y meta inválida", () => {
    expect(
      contributionInputSchema.safeParse({ goalId, amount: "0", date: "2026-12-01" }).success,
    ).toBe(false);
    expect(
      contributionInputSchema.safeParse({ goalId, amount: "5", date: "2026-13-01" }).success,
    ).toBe(false);
    expect(
      contributionInputSchema.safeParse({ goalId: "x", amount: "5", date: "2026-12-01" }).success,
    ).toBe(false);
  });
});
