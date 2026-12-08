import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BudgetsWindow, type BudgetsWindowRow } from "./BudgetsWindow";

const row = (over: Partial<BudgetsWindowRow> = {}): BudgetsWindowRow => ({
  categoryId: "c1",
  name: "Entretenimiento",
  colorIndex: 3,
  widthPct: 100,
  pctLabel: "104%",
  alert: "Excedido por $■■■■",
  tone: "warn",
  voucher: false,
  ...over,
});

describe("BudgetsWindow", () => {
  it("es una ventana no minimizable con el enlace editar a /metas/presupuestos", () => {
    render(<BudgetsWindow rows={[row()]} />);
    expect(screen.getByText("presupuestos.txt")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    const edit = screen.getByRole("link", { name: "Editar presupuestos" });
    expect(edit).toHaveAttribute("href", "/metas/presupuestos");
    expect(edit).toHaveTextContent("editar ›");
  });

  it("un rubro de vales lleva la etiqueta VALES y uno libre no", () => {
    render(
      <BudgetsWindow rows={[row({ voucher: true }), row({ categoryId: "c2", name: "Otro" })]} />,
    );
    expect(screen.getAllByText("VALES")).toHaveLength(1);
  });

  it("una fila con alerta muestra el texto de la alerta en --warn", () => {
    render(<BudgetsWindow rows={[row()]} />);
    const alert = screen.getByText("Excedido por $■■■■");
    expect(alert.className).toContain("text-(--warn)");
    expect(screen.getByText("104%").className).toContain("text-(--warn)");
  });

  it("en privado el texto no tiene montos y sí porcentajes", () => {
    const { container } = render(
      <BudgetsWindow
        rows={[
          row(),
          row({
            categoryId: "c2",
            name: "Comida",
            colorIndex: 0,
            widthPct: 82,
            pctLabel: "82%",
            alert: "Quedan $■■■■",
          }),
          row({
            categoryId: "c3",
            name: "Servicios",
            colorIndex: 2,
            widthPct: 61,
            pctLabel: "61%",
            alert: null,
            tone: "ink",
          }),
        ]}
      />,
    );
    const text = container.textContent ?? "";
    expect(text).not.toMatch(/\$\d/);
    expect(text).toMatch(/104%/);
    expect(text).toMatch(/61%/);
  });

  it("la barra usa el ancho dado, en el color del rubro si no hay alerta", () => {
    render(
      <BudgetsWindow
        rows={[row({ widthPct: 61, pctLabel: "61%", alert: null, tone: "ink", colorIndex: 2 })]}
      />,
    );
    const fill = screen.getByTestId("budget-fill-c1");
    expect(fill.style.width).toBe("61%");
    expect(fill.style.background).toBe("var(--cat-2)");
    expect(screen.getByText("61%").className).toContain("text-(--ink)");
    expect(screen.queryByText(/Quedan|Excedido/)).not.toBeInTheDocument();
  });

  it("sin filas invita a definir presupuestos", () => {
    render(<BudgetsWindow rows={[]} />);
    expect(screen.getByText("Aún no tienes presupuestos por rubro.")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Definir presupuestos" });
    expect(link).toHaveAttribute("href", "/metas/presupuestos");
    expect(link.className).toContain("min-h-11");
  });
});
