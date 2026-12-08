import { describe, expect, it } from "vitest";
import { INICIO_WINDOWS, moveWindow, normalizeLayout } from "./layout";

describe("normalizeLayout", () => {
  it("usa el orden de known cuando no hay nada guardado", () => {
    expect(normalizeLayout(null, INICIO_WINDOWS)).toEqual({
      order: ["habitos", "graficas", "resumen", "presupuestos", "vales"],
      minimized: [],
    });
  });

  it("agrega presupuestos al final de un layout guardado antes de la F4", () => {
    expect(
      normalizeLayout({ order: ["habitos", "graficas", "resumen"], minimized: [] }, INICIO_WINDOWS),
    ).toEqual({
      order: ["habitos", "graficas", "resumen", "presupuestos", "vales"],
      minimized: [],
    });
  });

  it("un layout guardado sin vales la agrega al final", () => {
    expect(
      normalizeLayout(
        { order: ["resumen", "habitos", "graficas", "presupuestos"], minimized: ["resumen"] },
        INICIO_WINDOWS,
      ),
    ).toEqual({
      order: ["resumen", "habitos", "graficas", "presupuestos", "vales"],
      minimized: ["resumen"],
    });
  });

  it("quita desconocidos y duplicados, y deja minimized dentro de order", () => {
    expect(
      normalizeLayout(
        { order: ["resumen", "x", "resumen"], minimized: ["x", "graficas"] },
        INICIO_WINDOWS,
      ),
    ).toEqual({
      order: ["resumen", "habitos", "graficas", "presupuestos", "vales"],
      minimized: ["graficas"],
    });
  });

  it("un ui_prefs guardado antes de la F3 recibe hábitos al final", () => {
    expect(
      normalizeLayout({ order: ["graficas", "resumen"], minimized: [] }, INICIO_WINDOWS),
    ).toEqual({
      order: ["graficas", "resumen", "habitos", "presupuestos", "vales"],
      minimized: [],
    });
  });

  it("agrega al final las ventanas nuevas en el orden de known", () => {
    expect(normalizeLayout({ order: ["c"], minimized: [] }, ["a", "b", "c"])).toEqual({
      order: ["c", "a", "b"],
      minimized: [],
    });
  });

  it("quita duplicados en minimized", () => {
    expect(
      normalizeLayout({ order: ["a", "b"], minimized: ["b", "b"] }, ["a", "b"]).minimized,
    ).toEqual(["b"]);
  });
});

describe("moveWindow", () => {
  it("mueve de una posición a la de destino", () => {
    expect(moveWindow(["a", "b", "c"], "a", "c")).toEqual(["b", "c", "a"]);
    expect(moveWindow(["a", "b", "c"], "c", "a")).toEqual(["c", "a", "b"]);
  });

  it("devuelve el mismo orden si un id no existe o son iguales", () => {
    expect(moveWindow(["a", "b"], "x", "a")).toEqual(["a", "b"]);
    expect(moveWindow(["a", "b"], "a", "a")).toEqual(["a", "b"]);
  });

  it("no muta la entrada", () => {
    const input = ["a", "b", "c"];
    moveWindow(input, "a", "c");
    expect(input).toEqual(["a", "b", "c"]);
  });
});
