import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ValesWindow } from "./ValesWindow";

const rows = [
  {
    categoryId: "a",
    name: "Súper",
    colorIndex: 0,
    spentLabel: "$900",
    limitLabel: "$1,000",
    cells: 9,
    alert: true,
  },
  {
    categoryId: "b",
    name: "Comida",
    colorIndex: 1,
    spentLabel: "$120",
    limitLabel: null,
    cells: null,
    alert: false,
  },
];

describe("ValesWindow", () => {
  it("es la ventana vales.dat minimizable con el saldo", () => {
    render(<ValesWindow balanceLabel="$2,500" rows={rows} />);
    expect(screen.getByRole("button", { name: "Minimizar vales.dat" })).toBeInTheDocument();
    expect(screen.getByText("Saldo de vales")).toBeInTheDocument();
    expect(screen.getByText("$2,500")).toBeInTheDocument();
  });

  it("con presupuesto muestra gastado de límite y 10 celdas, 9 llenas", () => {
    render(<ValesWindow balanceLabel="$2,500" rows={rows} />);
    expect(screen.getByText("$900 de $1,000")).toBeInTheDocument();
    const bar = screen.getByRole("img", { name: "Súper: $900 de $1,000" });
    expect(bar.children).toHaveLength(10);
    expect(bar.querySelectorAll('[data-filled="true"]')).toHaveLength(9);
  });

  it("sin presupuesto solo muestra lo gastado y no hay barra", () => {
    render(<ValesWindow balanceLabel="$2,500" rows={rows} />);
    expect(screen.getByText("$120")).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /Comida/ })).not.toBeInTheDocument();
  });

  it("con labels enmascarados no aparece ningún monto", () => {
    render(
      <ValesWindow
        balanceLabel="$■■■■"
        rows={[{ ...rows[0]!, spentLabel: "$■■■■", limitLabel: "$■■■■" }]}
      />,
    );
    expect(screen.getByText("$■■■■ de $■■■■")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/\d/);
  });
});
