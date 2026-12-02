import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Heatmap } from "./Heatmap";

const cells = Array.from({ length: 84 }, (_, i) => ({
  date: `2026-01-${String((i % 28) + 1).padStart(2, "0")}`,
  level: (i % 5 === 4 ? null : i % 4) as 0 | 1 | 2 | 3 | null,
}));

describe("Heatmap", () => {
  it("dibuja 84 celdas y muestra el porcentaje", () => {
    render(<Heatmap cells={cells} pct={74} />);
    const img = screen.getByRole("img");
    expect(img.children).toHaveLength(84);
    expect(screen.getByText("74% cumplido")).toBeInTheDocument();
    expect(screen.getByText("Constancia · 12 semanas")).toBeInTheDocument();
    expect(img).toHaveAttribute(
      "aria-label",
      "Mapa de calor de hábitos de 12 semanas: 74% cumplido",
    );
  });

  it("sin datos muestra —", () => {
    render(<Heatmap cells={cells} pct={null} />);
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.getByRole("img")).toHaveAttribute(
      "aria-label",
      "Mapa de calor de hábitos de 12 semanas: sin datos",
    );
  });
});
