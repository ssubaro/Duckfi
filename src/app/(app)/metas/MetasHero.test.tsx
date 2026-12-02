import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MetasHero, type MetasHeroProps } from "./MetasHero";

const props: MetasHeroProps = {
  source: "categories",
  leftLabel: "$450",
  totalLabel: "$1,500",
  usedPct: 70,
  negative: false,
  daysLeft: 11,
  segments: [
    { label: "Comida", colorIndex: 0, widthPct: 60 },
    { label: "Sin presupuesto", colorIndex: null, widthPct: 10 },
  ],
};

describe("MetasHero", () => {
  it("Te quedan en accent, total y días, % usado y la barra apilada", () => {
    render(<MetasHero {...props} />);
    expect(screen.getByTestId("metas-hero")).toBeInTheDocument();
    expect(screen.getByText("Te quedan")).toBeInTheDocument();
    expect(screen.getByText("$450")).toHaveClass("text-(--accent)", "font-pixel");
    expect(screen.getByText("de $1,500 · 11 días restantes")).toBeInTheDocument();
    expect(screen.getByText("70%")).toHaveClass("font-pixel");
    expect(
      screen.getByRole("img", { name: "Usado 70% del presupuesto total, dividido por rubro" }),
    ).toBeInTheDocument();
  });

  it("negativo en warn; singular con un día", () => {
    render(<MetasHero {...props} leftLabel="−$300" negative daysLeft={1} />);
    expect(screen.getByText("−$300")).toHaveClass("text-(--warn)");
    expect(screen.getByText("de $1,500 · 1 día restante")).toBeInTheDocument();
  });

  it("sin presupuesto: enlace a /metas/presupuestos en lugar del número y sin barra", () => {
    render(<MetasHero {...props} source="none" />);
    const link = screen.getByRole("link", { name: "Define tus presupuestos" });
    expect(link).toHaveAttribute("href", "/metas/presupuestos");
    expect(link.className).toContain("min-h-11");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.queryByText(/\$/)).not.toBeInTheDocument();
    expect(screen.getByText("11 días restantes")).toBeInTheDocument();
  });
});
