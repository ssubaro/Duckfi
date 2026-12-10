import { describe, expect, it } from "vitest";
import { accountInputSchema, categoryInputSchema } from "./catalog";

describe("categoryInputSchema", () => {
  const valid = { name: "Comida", kind: "expense", colorIndex: 0 };

  it("acepta un rubro válido y recorta el nombre", () => {
    const r = categoryInputSchema.safeParse({ ...valid, name: "  Café  " });
    expect(r.success && r.data.name).toBe("Café");
  });
  it("rechaza nombre vacío o solo espacios", () => {
    expect(categoryInputSchema.safeParse({ ...valid, name: "" }).success).toBe(false);
    expect(categoryInputSchema.safeParse({ ...valid, name: "   " }).success).toBe(false);
  });
  it("acepta 40 caracteres y rechaza 41", () => {
    expect(categoryInputSchema.safeParse({ ...valid, name: "a".repeat(40) }).success).toBe(true);
    expect(categoryInputSchema.safeParse({ ...valid, name: "a".repeat(41) }).success).toBe(false);
  });
  it("rechaza colorIndex fuera de 0–5 o no entero", () => {
    expect(categoryInputSchema.safeParse({ ...valid, colorIndex: 5 }).success).toBe(true);
    expect(categoryInputSchema.safeParse({ ...valid, colorIndex: 6 }).success).toBe(false);
    expect(categoryInputSchema.safeParse({ ...valid, colorIndex: -1 }).success).toBe(false);
    expect(categoryInputSchema.safeParse({ ...valid, colorIndex: 1.5 }).success).toBe(false);
  });
  it("rechaza un kind desconocido", () => {
    expect(categoryInputSchema.safeParse({ ...valid, kind: "transfer" }).success).toBe(false);
  });
});

describe("accountInputSchema", () => {
  const valid = { name: "Débito", type: "debit", initialBalance: "1,200" };

  it("convierte el saldo inicial a centavos", () => {
    const r = accountInputSchema.safeParse(valid);
    expect(r.success && r.data.initialBalanceCents).toBe(120000);
  });
  it("acepta saldo vacío, 0 y negativo (deuda de tarjeta)", () => {
    const empty = accountInputSchema.safeParse({ ...valid, initialBalance: "" });
    expect(empty.success && empty.data.initialBalanceCents).toBe(0);
    const neg = accountInputSchema.safeParse({
      ...valid,
      type: "credit",
      initialBalance: "-1,500",
    });
    expect(neg.success && neg.data.initialBalanceCents).toBe(-150000);
  });
  it("rechaza saldo mal formado", () => {
    expect(accountInputSchema.safeParse({ ...valid, initialBalance: "1.234" }).success).toBe(false);
    expect(accountInputSchema.safeParse({ ...valid, initialBalance: "abc" }).success).toBe(false);
  });
  it("con keepBalance y el saldo vacío no toca el saldo (modo privado)", () => {
    const r = accountInputSchema.safeParse({
      name: "X",
      type: "debit",
      initialBalance: "",
      keepBalance: true,
    });
    expect(r.success).toBe(true);
    expect(r.success && r.data.initialBalanceCents).toBeUndefined();
  });
  it("con keepBalance y un saldo escrito, usa ese saldo", () => {
    const r = accountInputSchema.safeParse({ ...valid, keepBalance: true });
    expect(r.success && r.data.initialBalanceCents).toBe(120000);
  });
  it("valida nombre 1–60 y tipo", () => {
    expect(accountInputSchema.safeParse({ ...valid, name: " " }).success).toBe(false);
    expect(accountInputSchema.safeParse({ ...valid, name: "a".repeat(60) }).success).toBe(true);
    expect(accountInputSchema.safeParse({ ...valid, name: "a".repeat(61) }).success).toBe(false);
    expect(accountInputSchema.safeParse({ ...valid, type: "crypto" }).success).toBe(false);
  });
});

describe("accountInputSchema Vales", () => {
  const id = "11111111-1111-4111-8111-111111111111";
  const base = { name: "Edenred", type: "voucher", initialBalance: "" };
  const monthly = { monthlyAmount: "1,130", renewalDay: "17" };

  it("exige al menos un rubro", () => {
    const r = accountInputSchema.safeParse({ ...base, ...monthly, categoryIds: [] });
    expect(r.success).toBe(false);
    expect(!r.success && r.error.issues[0]?.message).toBe("Elige al menos un rubro para los vales");
  });
  it("acepta rubros y quita duplicados", () => {
    const r = accountInputSchema.safeParse({ ...base, ...monthly, categoryIds: [id, id] });
    expect(r.success && r.data.categoryIds).toEqual([id]);
  });
  describe("monto mensual y día de renovación", () => {
    const ok = { ...base, categoryIds: [id], monthlyAmount: "1,130", renewalDay: "17" };

    it("convierte el monto a centavos y el día a entero, sin saldo inicial", () => {
      const r = accountInputSchema.safeParse(ok);
      expect(r.success && r.data).toMatchObject({
        monthlyAmountCents: 113000,
        renewalDay: 17,
        initialBalanceCents: undefined,
      });
    });
    it("exige monto mensual mayor a 0", () => {
      for (const monthlyAmount of ["", "0", "abc"]) {
        const r = accountInputSchema.safeParse({ ...ok, monthlyAmount });
        expect(!r.success && r.error.issues[0]?.message).toBe(
          "Escribe el monto mensual de los vales",
        );
      }
    });
    it("con monto y día vacíos el primer error es el del monto", () => {
      const r = accountInputSchema.safeParse({ ...ok, monthlyAmount: "", renewalDay: "" });
      expect(!r.success && r.error.issues[0]?.message).toBe(
        "Escribe el monto mensual de los vales",
      );
    });
    it("el día va del 1 al 31", () => {
      for (const renewalDay of ["", "0", "32", "1.5", "x"]) {
        const r = accountInputSchema.safeParse({ ...ok, renewalDay });
        expect(!r.success && r.error.issues[0]?.message).toBe(
          "El día de renovación va del 1 al 31",
        );
      }
      for (const renewalDay of ["1", "29", "30", "31"]) {
        expect(accountInputSchema.safeParse({ ...ok, renewalDay }).success).toBe(true);
      }
    });
    it("con keepMonthly y el monto vacío lo deja sin tocar", () => {
      const r = accountInputSchema.safeParse({ ...ok, monthlyAmount: "", keepMonthly: true });
      expect(r.success && r.data.monthlyAmountCents).toBeUndefined();
      expect(r.success).toBe(true);
    });
    it("en otros tipos no devuelve monto ni día", () => {
      const r = accountInputSchema.safeParse({ ...ok, type: "debit" });
      expect(r.success && r.data).toMatchObject({
        monthlyAmountCents: undefined,
        renewalDay: undefined,
      });
    });
  });
  it("en otros tipos ignora los rubros", () => {
    const r = accountInputSchema.safeParse({ ...base, type: "debit", categoryIds: [id] });
    expect(r.success && r.data.categoryIds).toEqual([]);
  });
});
