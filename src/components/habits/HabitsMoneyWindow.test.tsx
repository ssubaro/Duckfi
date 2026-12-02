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
    expect(container.textContent).toContain("50% más");
  });

  it("muestra los promedios cuando no está oculto", () => {
    render(<HabitsMoneyWindow rows={[row]} hidden={false} />);
    expect(screen.getByText(/Con el hábito \$100/)).toBeInTheDocument();
    expect(screen.getByText(/Sin el hábito \$150/)).toBeInTheDocument();
  });

  it("sin filas muestra el texto vacío", () => {
    render(<HabitsMoneyWindow rows={[]} hidden={false} />);
    expect(
      screen.getByText("Vincula un hábito a un rubro de gasto para comparar."),
    ).toBeInTheDocument();
  });
});
