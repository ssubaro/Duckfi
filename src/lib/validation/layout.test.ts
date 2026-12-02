import { describe, expect, it } from "vitest";
import { layoutInputSchema } from "./layout";

const ok = { screen: "inicio", order: ["resumen", "graficas"], minimized: ["graficas"] };

describe("layoutInputSchema", () => {
  it("acepta un layout válido", () => {
    expect(layoutInputSchema.safeParse(ok).success).toBe(true);
  });
  it("rechaza otra pantalla", () => {
    expect(layoutInputSchema.safeParse({ ...ok, screen: "otra" }).success).toBe(false);
  });
  it("rechaza ids desconocidos", () => {
    expect(layoutInputSchema.safeParse({ ...ok, order: ["x"] }).success).toBe(false);
    expect(layoutInputSchema.safeParse({ ...ok, minimized: ["x"] }).success).toBe(false);
  });
  it("rechaza duplicados", () => {
    expect(layoutInputSchema.safeParse({ ...ok, order: ["resumen", "resumen"] }).success).toBe(
      false,
    );
    expect(
      layoutInputSchema.safeParse({ ...ok, minimized: ["graficas", "graficas"] }).success,
    ).toBe(false);
  });
  it("rechaza más de 10 elementos", () => {
    const many = Array.from({ length: 11 }, () => "resumen");
    expect(layoutInputSchema.safeParse({ ...ok, order: many }).success).toBe(false);
  });
  it("rechaza minimized que no está en order", () => {
    expect(
      layoutInputSchema.safeParse({ ...ok, order: ["resumen"], minimized: ["graficas"] }).success,
    ).toBe(false);
  });
});
