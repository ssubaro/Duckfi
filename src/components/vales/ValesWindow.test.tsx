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

const head = {
  remainingLabel: "$1,200 de $1,500",
  tone: "ink" as const,
  renewalText: "Se renuevan el 28 dic",
};

describe("ValesWindow", () => {
  it("es la ventana vales.dat minimizable con Te quedan y la renovación", () => {
    render(<ValesWindow {...head} rows={rows} />);
    expect(screen.getByRole("button", { name: "Minimizar vales.dat" })).toBeInTheDocument();
    expect(screen.getByText("Te quedan")).toBeInTheDocument();
    expect(screen.queryByText("Saldo de vales")).not.toBeInTheDocument();
    expect(screen.getByText("$1,200 de $1,500")).toBeInTheDocument();
    expect(screen.getByText("Se renuevan el 28 dic")).toBeInTheDocument();
  });

  it("con tono warn el restante usa el color de aviso", () => {
    render(<ValesWindow {...head} tone="warn" remainingLabel="−$200 de $1,500" rows={rows} />);
    expect(screen.getByText("−$200 de $1,500")).toHaveClass("text-(--warn)");
  });

  it("con presupuesto muestra gastado de límite y 10 celdas, 9 llenas", () => {
    render(<ValesWindow {...head} rows={rows} />);
    expect(screen.getByText("$900 de $1,000")).toBeInTheDocument();
    const bar = screen.getByRole("img", { name: "Súper: $900 de $1,000" });
    expect(bar.children).toHaveLength(10);
    expect(bar.querySelectorAll('[data-filled="true"]')).toHaveLength(9);
  });

  it("sin presupuesto solo muestra lo gastado y no hay barra", () => {
    render(<ValesWindow {...head} rows={rows} />);
    expect(screen.getByText("$120")).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: /Comida/ })).not.toBeInTheDocument();
  });

  it("con labels enmascarados no aparece ningún monto", () => {
    render(
      <ValesWindow
        {...head}
        remainingLabel="$■■■■ de $■■■■"
        rows={[{ ...rows[0]!, spentLabel: "$■■■■", limitLabel: "$■■■■" }]}
      />,
    );
    expect(screen.getAllByText("$■■■■ de $■■■■")).toHaveLength(2);
    // La fecha de renovación no es un monto: solo los importes se enmascaran.
    expect(document.body.textContent).not.toMatch(/\$\d/);
  });
});
