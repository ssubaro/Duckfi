import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ChartsWindow } from "./ChartsWindow";

const breakdown = [
  { name: "Comida", colorIndex: 0, cents: 340_000, pct: 34 },
  { name: "Transporte", colorIndex: 1, cents: 660_000, pct: 66 },
];
const trend = [
  { label: "JUN", incomeCents: 1_000_000, expenseCents: 800_000 },
  { label: "JUL", incomeCents: 1_000_000, expenseCents: 700_000 },
  { label: "AGO", incomeCents: 1_100_000, expenseCents: 900_000 },
  { label: "SEP", incomeCents: 1_000_000, expenseCents: 850_000 },
  { label: "OCT", incomeCents: 1_000_000, expenseCents: 900_000 },
  { label: "NOV", incomeCents: 1_200_000, expenseCents: 690_000 },
];
const savings = [
  { label: "Q1 AGO", rate: 9 },
  { label: "Q2 AGO", rate: 30 },
  { label: "Q1 SEP", rate: null },
  { label: "Q2 SEP", rate: 12 },
  { label: "Q1 OCT", rate: 14 },
  { label: "Q2 OCT", rate: 15 },
  { label: "Q1 NOV", rate: 16 },
  { label: "Q2 NOV", rate: 18 },
];

const setup = (over: Partial<Parameters<typeof ChartsWindow>[0]> = {}) =>
  render(
    <ChartsWindow
      breakdown={breakdown}
      trend={trend}
      savings={savings}
      hidden={false}
      isCurrent
      {...over}
    />,
  );

describe("ChartsWindow", () => {
  it("las flechas cambian de pestaña y mueven aria-selected", () => {
    setup();
    const [rubros, tendencia, ahorro] = screen.getAllByRole("tab");
    expect(rubros).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(rubros!, { key: "ArrowRight" });
    expect(tendencia).toHaveAttribute("aria-selected", "true");
    expect(rubros).toHaveAttribute("aria-selected", "false");
    fireEvent.keyDown(tendencia!, { key: "ArrowRight" });
    expect(ahorro).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(ahorro!, { key: "ArrowLeft" });
    expect(tendencia).toHaveAttribute("aria-selected", "true");
  });

  it("en privado no hay montos pero sí porcentajes, en todas las pestañas", () => {
    const { container } = setup({ hidden: true });
    expect(container.textContent).not.toMatch(/\$\d/);
    expect(container.textContent).toContain("34%");
    fireEvent.click(screen.getByRole("tab", { name: "TENDENCIA" }));
    expect(container.innerHTML).not.toMatch(/\$\d/);
    expect(container.textContent).toContain("gastos ▼ 23%");
    fireEvent.click(screen.getByRole("tab", { name: "AHORRO" }));
    expect(container.innerHTML).not.toMatch(/\$\d/);
  });

  it("sin gastos muestra el texto vacío", () => {
    setup({ breakdown: [] });
    expect(screen.getByText("Sin gastos en este periodo")).toBeInTheDocument();
  });

  it("tendencia visible: nota con el neto del último mes", () => {
    setup();
    fireEvent.click(screen.getByRole("tab", { name: "TENDENCIA" }));
    expect(screen.getByText("nov: +$5.1k")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /tendencia/i })).toBeInTheDocument();
  });

  it("un rate de 30 queda con altura de 96 px; null es barra vacía con alt", () => {
    setup();
    fireEvent.click(screen.getByRole("tab", { name: "AHORRO" }));
    const bars = screen.getAllByTestId("savings-bar");
    expect(bars[1]).toHaveStyle({ height: "96px" });
    expect(bars[0]).toHaveStyle({ height: "43.2px" });
    expect(screen.getByText("sin ingresos")).toBeInTheDocument();
    expect(screen.getByText("Meta 20%")).toBeInTheDocument();
    expect(screen.getByText("Q1 AGO")).toBeInTheDocument();
    expect(screen.getByText("18% AHORA")).toBeInTheDocument();
  });

  it("periodo pasado: la última etiqueta es la de la quincena", () => {
    setup({ isCurrent: false });
    fireEvent.click(screen.getByRole("tab", { name: "AHORRO" }));
    expect(screen.getByText("Q2 NOV")).toBeInTheDocument();
  });

  describe("color de la nota de tendencia", () => {
    const withLast = (income: number, expense: number, prevExpense = 800_000) =>
      trend.map((t, i) =>
        i === 5
          ? { ...t, incomeCents: income, expenseCents: expense }
          : i === 4
            ? { ...t, expenseCents: prevExpense }
            : t,
      );
    const open = (props: Partial<Parameters<typeof ChartsWindow>[0]>) => {
      setup(props);
      fireEvent.click(screen.getByRole("tab", { name: "TENDENCIA" }));
    };

    it("neto negativo usa el color de gasto", () => {
      open({ trend: withLast(500_000, 620_000) });
      expect(screen.getByText(/^nov: −/)).toHaveClass("text-(--expense)");
    });
    it("neto positivo usa el color up", () => {
      open({});
      expect(screen.getByText("nov: +$5.1k")).toHaveClass("text-(--up)");
    });
    it("privado: gastos ▲ usa el color de gasto", () => {
      open({ hidden: true, trend: withLast(1_000_000, 872_000) });
      expect(screen.getByText("gastos ▲ 9%")).toHaveClass("text-(--expense)");
    });
    it("privado: gastos ▼ usa el color up", () => {
      open({ hidden: true });
      expect(screen.getByText("gastos ▼ 23%")).toHaveClass("text-(--up)");
    });
    it("privado: 0% se lee sin cambio, no ▼ 0%", () => {
      open({ hidden: true, trend: withLast(1_000_000, 800_000) });
      expect(screen.getByText("gastos sin cambio")).toBeInTheDocument();
      expect(screen.queryByText(/▼ 0%/)).toBeNull();
    });
  });
});
