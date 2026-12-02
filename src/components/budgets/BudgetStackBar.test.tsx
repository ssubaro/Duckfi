import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BudgetStackBar } from "./BudgetStackBar";

describe("BudgetStackBar", () => {
  const segments = [
    { label: "Comida", colorIndex: 0, widthPct: 41.2 },
    { label: "Transporte", colorIndex: 7, widthPct: 20 },
    { label: "Sin presupuesto", colorIndex: null, widthPct: 12.5 },
  ];

  it("es una imagen con el aria-label del mockup", () => {
    render(<BudgetStackBar segments={segments} usedPct={89} />);
    expect(
      screen.getByRole("img", { name: "Usado 89% del presupuesto total, dividido por rubro" }),
    ).toBeInTheDocument();
  });

  it("el fondo vacío usa --empty (blanco en claro, --bg en oscuro, como el mockup)", () => {
    render(<BudgetStackBar segments={segments} usedPct={89} />);
    expect(screen.getByRole("img").className).toContain("bg-(--empty)");
  });

  it("un span por segmento con su ancho y su color (--muted para Sin presupuesto)", () => {
    render(<BudgetStackBar segments={segments} usedPct={89} />);
    const spans = Array.from(screen.getByRole("img").children) as HTMLElement[];
    expect(spans).toHaveLength(3);
    expect(spans.map((s) => s.tagName)).toEqual(["SPAN", "SPAN", "SPAN"]);
    expect(spans.map((s) => s.style.width)).toEqual(["41.2%", "20%", "12.5%"]);
    expect(spans[0]!.style.background).toBe("var(--cat-0)");
    expect(spans[1]!.style.background).toBe("var(--cat-1)");
    expect(spans[2]!.style.background).toBe("var(--muted)");
  });

  it("sin segmentos queda la barra vacía", () => {
    render(<BudgetStackBar segments={[]} usedPct={0} />);
    expect(
      screen.getByRole("img", { name: "Usado 0% del presupuesto total, dividido por rubro" })
        .children,
    ).toHaveLength(0);
  });
});
