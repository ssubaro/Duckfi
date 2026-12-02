import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HabitsMoneyWindow, type HabitMoneyRow } from "./HabitsMoneyWindow";

const row: HabitMoneyRow = {
  habitId: "h1",
  habitName: "Cocinar",
  categoryLabel: "Comida",
  result: {
    status: "ok",
    daysOfData: 20,
    withDays: 10,
    withoutDays: 10,
    withAvgCents: 10000,
    withoutAvgCents: 15000,
    diffPct: 50,
  },
};

describe("HabitsMoneyWindow", () => {
  it("en modo privado oculta montos pero conserva el porcentaje", () => {
    const { container } = render(<HabitsMoneyWindow rows={[row]} hidden />);
    expect(container.textContent).not.toMatch(/\$\d/);
    expect(container.textContent).toContain("$■■■■/día");
    expect(container.textContent).toContain("50% más");
  });

  it("dos filas con y sin el hábito, barras relativas al mayor y % resaltado", () => {
    render(<HabitsMoneyWindow rows={[row]} hidden={false} />);
    expect(screen.getByText("Comida · días con «Cocinar»")).toBeInTheDocument();
    expect(screen.getByText("Comida · días sin «Cocinar»")).toBeInTheDocument();
    expect(screen.getByText("$100/día")).toHaveClass("font-bold");
    expect(screen.getByText("$150/día")).toBeInTheDocument();
    const bars = screen.getAllByTestId("habit-money-bar");
    expect(bars[0]).toHaveStyle({ width: "67%", background: "var(--up)" });
    expect(bars[1]).toHaveStyle({ width: "100%", background: "var(--warn)" });
    const pct = screen.getByText("50% más");
    expect(pct.tagName).toBe("STRONG");
    expect(pct).toHaveStyle({ color: "var(--warn)" });
    expect(screen.getByText(/Los días sin «Cocinar» gastas/)).toHaveTextContent(
      "Los días sin «Cocinar» gastas 50% más en Comida.",
    );
  });

  it("menos en --up", () => {
    const less: HabitMoneyRow = {
      ...row,
      result: { ...row.result, withAvgCents: 20000, withoutAvgCents: 10000, diffPct: -50 },
    } as HabitMoneyRow;
    render(<HabitsMoneyWindow rows={[less]} hidden={false} />);
    expect(screen.getByText("50% menos")).toHaveStyle({ color: "var(--up)" });
  });

  it("sin datos suficientes muestra el hábito y la frase, sin barras", () => {
    const short: HabitMoneyRow = {
      ...row,
      result: { status: "insufficient", reason: "days", daysOfData: 4 },
    };
    render(<HabitsMoneyWindow rows={[short]} hidden={false} />);
    expect(screen.getByText("Comida · «Cocinar»")).toBeInTheDocument();
    expect(
      screen.getByText("Faltan 10 días de datos para comparar (mínimo 14)."),
    ).toBeInTheDocument();
    expect(screen.queryAllByTestId("habit-money-bar")).toHaveLength(0);
  });

  it("sin filas muestra el texto vacío", () => {
    render(<HabitsMoneyWindow rows={[]} hidden={false} />);
    expect(
      screen.getByText("Vincula un hábito a un rubro de gasto para comparar."),
    ).toBeInTheDocument();
  });
});
