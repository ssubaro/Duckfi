import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DuckMark } from "./DuckMark";

describe("DuckMark", () => {
  it("es una imagen con nombre accesible", () => {
    render(<DuckMark size="login" />);
    expect(screen.getByRole("img", { name: "Pato de Duckfi" })).toBeInTheDocument();
  });

  it("login: cuadrícula de 20x29 a 5 px = 100x145", () => {
    render(<DuckMark size="login" />);
    const svg = screen.getByRole("img");
    expect(svg).toHaveAttribute("viewBox", "0 0 20 29");
    expect(svg).toHaveAttribute("width", "100");
    expect(svg).toHaveAttribute("height", "145");
  });

  it("icon: cuadrícula de 14x11", () => {
    render(<DuckMark size="icon" />);
    expect(screen.getByRole("img")).toHaveAttribute("viewBox", "0 0 14 11");
  });

  it("dibuja rects y sigue el tema con variables CSS (sin colores fijos)", () => {
    const { container } = render(<DuckMark size="login" />);
    const rects = container.querySelectorAll("rect");
    expect(rects.length).toBeGreaterThan(50);
    for (const r of rects) expect(r.getAttribute("fill")).toMatch(/^var\(--duck-/);
  });
});
