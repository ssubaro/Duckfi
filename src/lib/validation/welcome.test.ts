import { describe, expect, it } from "vitest";
import { CATEGORY_TEMPLATES } from "@/lib/domain/welcome";
import { ensureAccountInputSchema, templateInputSchema } from "./welcome";

const basic = CATEGORY_TEMPLATES[0]!;

describe("templateInputSchema", () => {
  it("acepta Básica", () => {
    const r = templateInputSchema.safeParse({ expenses: basic.expenses, incomes: basic.incomes });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.expenses).toEqual([...basic.expenses]);
  });

  it("recorta espacios", () => {
    const r = templateInputSchema.safeParse({
      expenses: ["  Comida ", "Otros"],
      incomes: [" Sueldo"],
    });
    expect(r.success && r.data).toEqual({ expenses: ["Comida", "Otros"], incomes: ["Sueldo"] });
  });

  it("propaga el primer mensaje de normalizeTemplateNames", () => {
    const r = templateInputSchema.safeParse({
      expenses: ["Comida", "comida", "Otros"],
      incomes: ["Sueldo"],
    });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe("Hay rubros repetidos");
  });

  it("rechaza si falta Otros", () => {
    const r = templateInputSchema.safeParse({ expenses: ["Comida"], incomes: ["Sueldo"] });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe("Deja el rubro Otros");
  });

  it("rechaza formas que no son listas de texto", () => {
    expect(templateInputSchema.safeParse({ expenses: "Otros", incomes: [] }).success).toBe(false);
    expect(templateInputSchema.safeParse(null).success).toBe(false);
  });
});

describe("ensureAccountInputSchema", () => {
  it("acepta débito y crédito", () => {
    expect(
      ensureAccountInputSchema.safeParse({ name: "Débito Banco Ejemplo", type: "debit" }).success,
    ).toBe(true);
    expect(
      ensureAccountInputSchema.safeParse({ name: "Tarjeta de crédito", type: "credit" }).success,
    ).toBe(true);
  });

  it("recorta el nombre", () => {
    const r = ensureAccountInputSchema.safeParse({ name: "  Nómina ", type: "debit" });
    expect(r.success && r.data.name).toBe("Nómina");
  });

  it("rechaza nombre vacío", () => {
    const r = ensureAccountInputSchema.safeParse({ name: "   ", type: "debit" });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe("Escribe un nombre");
  });

  it("rechaza nombre de más de 60 caracteres", () => {
    const r = ensureAccountInputSchema.safeParse({ name: "a".repeat(61), type: "debit" });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe("Máximo 60 caracteres");
  });

  it.each(["voucher", "cash", "otro"])("rechaza el tipo %s", (type) => {
    const r = ensureAccountInputSchema.safeParse({ name: "X", type });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0]?.message).toBe("Elige un tipo de cuenta");
  });
});
