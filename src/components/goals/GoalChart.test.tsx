import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GoalChart, type GoalChartGeometry } from "./GoalChart";

const geometry: GoalChartGeometry = {
  hist: "0,116 17,110 34,100",
  area: "0,116 0,116 17,110 34,100 34,116",
  proj: "34,100 340,14",
  nowX: 34,
  dot: { x: 336, y: 10 },
  startLabel: "AGO 2026",
  targetLabel: "JUN 2027",
};

describe("GoalChart", () => {
  it("dibuja el SVG 340x120 con su aria-label", () => {
    render(<GoalChart geometry={geometry} tone="up" ariaLabel="Fondo: 62% ahorrado" />);
    const svg = screen.getByRole("img", { name: "Fondo: 62% ahorrado" });
    expect(svg.getAttribute("viewBox")).toBe("0 0 340 120");
    expect(svg.getAttribute("preserveAspectRatio")).toBe("none");
    expect(svg.querySelector("polygon")?.getAttribute("points")).toBe(geometry.area);
    expect(svg.querySelector('polyline[data-line="hist"]')?.getAttribute("points")).toBe(
      geometry.hist,
    );
    const now = svg.querySelector('line[data-line="now"]')!;
    expect(now.getAttribute("x1")).toBe("34");
    expect(now.getAttribute("x2")).toBe("34");
  });

  it("la proyección y el cuadro usan --up a tiempo y --warn tarde", () => {
    const { rerender, container } = render(
      <GoalChart geometry={geometry} tone="up" ariaLabel="x" />,
    );
    const proj = () => container.querySelector('polyline[data-line="proj"]')!;
    expect(proj().getAttribute("stroke")).toBe("var(--up)");
    expect(proj().getAttribute("stroke-dasharray")).toBe("6 5");
    rerender(<GoalChart geometry={geometry} tone="warn" ariaLabel="x" />);
    expect(proj().getAttribute("stroke")).toBe("var(--warn)");
    const dot = container.querySelector("rect")!;
    expect(dot.getAttribute("fill")).toBe("var(--warn)");
    expect(dot.getAttribute("x")).toBe("336");
    expect(dot.getAttribute("y")).toBe("10");
  });

  it("sin proyección no hay línea punteada ni cuadro", () => {
    const { container } = render(
      <GoalChart geometry={{ ...geometry, proj: null, dot: null }} tone="up" ariaLabel="x" />,
    );
    expect(container.querySelector('polyline[data-line="proj"]')).toBeNull();
    expect(container.querySelector("rect")).toBeNull();
  });

  it("muestra las etiquetas inicio / HOY / META", () => {
    render(<GoalChart geometry={geometry} tone="up" ariaLabel="x" />);
    expect(screen.getByText("AGO 2026")).toBeInTheDocument();
    expect(screen.getByText("HOY")).toBeInTheDocument();
    expect(screen.getByText("META JUN 2027")).toBeInTheDocument();
  });
});
