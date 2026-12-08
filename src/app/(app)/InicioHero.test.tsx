import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { InicioHero } from "./InicioHero";

describe("InicioHero", () => {
  it("periodo actual: Disponible hoy en accent y días restantes", () => {
    render(<InicioHero kind="current" availableCents={41_200} daysLeft={11} hidden={false} />);
    expect(screen.getByText("Disponible hoy")).toBeInTheDocument();
    expect(screen.getByText("$412")).toHaveClass("text-(--accent)");
    expect(screen.getByText("11 días restantes")).toBeInTheDocument();
  });

  it("negativo en warn; singular con un día", () => {
    render(<InicioHero kind="current" availableCents={-5_000} daysLeft={1} hidden={false} />);
    expect(screen.getByText("−$50")).toHaveClass("text-(--warn)");
    expect(screen.getByText("1 día restante")).toBeInTheDocument();
  });

  it("sin presupuesto: enlace a Presupuestos en lugar del número", () => {
    render(<InicioHero kind="current" availableCents={null} daysLeft={5} hidden={false} />);
    expect(screen.getByRole("link", { name: "Define tu presupuesto" })).toHaveAttribute(
      "href",
      "/metas/presupuestos",
    );
    expect(screen.queryByText(/\$/)).not.toBeInTheDocument();
  });

  it("modo privado oculta el monto", () => {
    render(<InicioHero kind="current" availableCents={41_200} daysLeft={11} hidden />);
    expect(screen.getByText("$■■■■")).toBeInTheDocument();
  });

  it("periodo cerrado: resultado con signo y color", () => {
    const { rerender } = render(
      <InicioHero
        kind="closed"
        resultCents={210_000}
        periodsBack={1}
        type="quincena"
        hidden={false}
      />,
    );
    expect(screen.getByText("Resultado del periodo")).toBeInTheDocument();
    expect(screen.getByText("+$2,100")).toHaveClass("text-(--up)");
    expect(screen.getByText("Cerrado · quincena 1 atrás")).toBeInTheDocument();

    rerender(<InicioHero kind="closed" resultCents={-50_000} periodsBack={3} type="mes" hidden />);
    expect(screen.getByText("−$■■■■")).toHaveClass("text-(--warn)");
    expect(screen.getByText("Cerrado · mes 3 atrás")).toBeInTheDocument();
  });
});
