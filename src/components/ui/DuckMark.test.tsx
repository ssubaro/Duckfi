import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DuckMark } from "./DuckMark";

describe("DuckMark", () => {
  it("es una imagen con nombre accesible", () => {
    render(<DuckMark />);
    expect(screen.getByRole("img", { name: "Pato de Duckfi" })).toBeInTheDocument();
  });

  it("cell=5 por defecto: cuadrícula de 20x29 = 100x145", () => {
    render(<DuckMark />);
    const svg = screen.getByRole("img");
    expect(svg).toHaveAttribute("viewBox", "0 0 100 145");
    expect(svg).toHaveAttribute("width", "100");
    expect(svg).toHaveAttribute("height", "145");
  });

  it("cell=13 escala la misma rejilla de 20x29", () => {
    render(<DuckMark cell={13} />);
    const svg = screen.getByRole("img");
    expect(svg).toHaveAttribute("viewBox", "0 0 260 377");
    expect(svg).toHaveAttribute("width", "260");
    expect(svg).toHaveAttribute("height", "377");
  });

  it("dibuja rects y sigue el tema con variables CSS (sin colores fijos)", () => {
    const { container } = render(<DuckMark />);
    const rects = container.querySelectorAll("rect");
    expect(rects.length).toBeGreaterThan(50);
    for (const r of rects) expect(r.getAttribute("fill")).toMatch(/^var\(--duck-[a-z]\)$/);
  });
});
