import { describe, expect, it } from "vitest";
import { habitInputSchema, habitLogInputSchema } from "./habit";

const ID = "d0c0f1d0-0000-4000-8000-0000000000e1";
const ID2 = "d0c0f1d0-0000-4000-8000-0000000000e2";
const NAME_ERROR = "Escribe un nombre de 1 a 40 caracteres";

describe("habitInputSchema", () => {
  it("acepta un hábito válido y recorta el nombre", () => {
    const r = habitInputSchema.safeParse({ name: "  Leer  ", categoryIds: [ID] });
    expect(r.success && r.data.name).toBe("Leer");
  });
  it("rechaza un nombre vacío con el mensaje exacto", () => {
    const r = habitInputSchema.safeParse({ name: "  ", categoryIds: [] });
    expect(!r.success && r.error.issues[0]?.message).toBe(NAME_ERROR);
  });
  it("acepta 40 caracteres y rechaza 41", () => {
    expect(habitInputSchema.safeParse({ name: "a".repeat(40), categoryIds: [] }).success).toBe(
      true,
    );
    const r = habitInputSchema.safeParse({ name: "a".repeat(41), categoryIds: [] });
    expect(!r.success && r.error.issues[0]?.message).toBe(NAME_ERROR);
  });
  it("rechaza más de 6 rubros", () => {
    const ids = Array.from({ length: 7 }, (_, i) => `d0c0f1d0-0000-4000-8000-00000000000${i}`);
    expect(habitInputSchema.safeParse({ name: "Leer", categoryIds: ids }).success).toBe(false);
    expect(habitInputSchema.safeParse({ name: "Leer", categoryIds: ids.slice(0, 6) }).success).toBe(
      true,
    );
  });
  it("rechaza ids repetidos o que no son uuid", () => {
    expect(habitInputSchema.safeParse({ name: "Leer", categoryIds: [ID, ID] }).success).toBe(false);
    expect(habitInputSchema.safeParse({ name: "Leer", categoryIds: ["x"] }).success).toBe(false);
    expect(habitInputSchema.safeParse({ name: "Leer", categoryIds: [ID, ID2] }).success).toBe(true);
  });
});

describe("habitLogInputSchema", () => {
  const valid = { habitId: ID, date: "2026-12-01", done: true };
  it("acepta un log válido", () => {
    expect(habitLogInputSchema.safeParse(valid).success).toBe(true);
  });
  it("rechaza una fecha mal formada", () => {
    expect(habitLogInputSchema.safeParse({ ...valid, date: "2026-12-1" }).success).toBe(false);
  });
  it("rechaza done como texto", () => {
    expect(habitLogInputSchema.safeParse({ ...valid, done: "true" }).success).toBe(false);
  });
  it("rechaza un habitId que no es uuid", () => {
    expect(habitLogInputSchema.safeParse({ ...valid, habitId: "x" }).success).toBe(false);
  });
});
