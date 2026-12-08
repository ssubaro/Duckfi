import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BudgetCellsWindow } from "./BudgetCellsWindow";

const rows = [
  {
    name: "Entretenimiento",
    colorIndex: 3,
    cells: 10,
    label: "104% · excedido",
    alert: true,
    voucher: false,
  },
  { name: "Comida", colorIndex: 0, cells: 8, label: "82% · cerca", alert: true, voucher: false },
  { name: "Transporte", colorIndex: 1, cells: 5, label: "45%", alert: false, voucher: false },
];

describe("BudgetCellsWindow", () => {
  it("un rubro de vales lleva la etiqueta VALES", () => {
    render(<BudgetCellsWindow rows={[{ ...rows[2]!, voucher: true }, rows[1]!]} more={0} />);
    expect(screen.getAllByText("VALES")).toHaveLength(1);
  });

  it("es la ventana presupuestos.txt minimizable de Inicio", () => {
    render(<BudgetCellsWindow rows={rows} more={0} />);
    expect(screen.getByRole("button", { name: "Minimizar presupuestos.txt" })).toBeInTheDocument();
  });

  it("con cells: 8 hay 8 celdas llenas de 10, en el color del rubro", () => {
    render(<BudgetCellsWindow rows={rows} more={0} />);
    const grid = screen.getByRole("img", { name: "Comida: 82% · cerca" });
    const cells = Array.from(grid.children) as HTMLElement[];
    expect(cells).toHaveLength(10);
    const filled = cells.filter((c) => c.dataset.filled === "true");
    expect(filled).toHaveLength(8);
    expect(filled.every((c) => c.style.background === "var(--cat-0)")).toBe(true);
    expect(cells.slice(8).every((c) => c.className.includes("bg-(--empty)"))).toBe(true);
  });

  it('"82% · cerca" va en bold --warn y "45%" en tinta', () => {
    render(<BudgetCellsWindow rows={rows} more={0} />);
    const near = screen.getByText("82% · cerca");
    expect(near.className).toContain("text-(--warn)");
    expect(near.className).toContain("font-bold");
    expect(screen.getByText("45%").className).not.toContain("text-(--warn)");
  });

  it('con more: 2 aparece "y 2 más en Metas ›" hacia /metas', () => {
    render(<BudgetCellsWindow rows={rows} more={2} />);
    expect(screen.getByRole("link", { name: "y 2 más en Metas ›" })).toHaveAttribute(
      "href",
      "/metas",
    );
  });

  it("con more: 0 no hay enlace a Metas", () => {
    render(<BudgetCellsWindow rows={rows} more={0} />);
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("sin filas invita a definir presupuestos", () => {
    render(<BudgetCellsWindow rows={[]} more={0} />);
    expect(screen.getByText("Sin presupuestos por rubro.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Definir" })).toHaveAttribute(
      "href",
      "/metas/presupuestos",
    );
  });

  it("respeta windowProps (minimizada no muestra filas)", () => {
    render(
      <BudgetCellsWindow
        rows={rows}
        more={0}
        windowProps={{ minimized: true, onToggleMinimize: () => {} }}
      />,
    );
    expect(screen.queryByText("Comida")).not.toBeInTheDocument();
  });
});
