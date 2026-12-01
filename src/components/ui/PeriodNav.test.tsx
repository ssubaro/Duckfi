import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { periodContaining, shiftPeriod } from "@/lib/domain/period";
import { PeriodNav } from "./PeriodNav";

const current = periodContaining("2026-12-01", "quincena");
const hrefFor = (p: { start: string }) => `/movimientos?period=${p.start}`;

function renderNav(offset: number) {
  const period = shiftPeriod(current, -offset);
  render(
    <PeriodNav
      period={period}
      minStart={shiftPeriod(current, -12).start}
      maxStart={current.start}
      hrefFor={hrefFor}
    />,
  );
  return period;
}

describe("PeriodNav", () => {
  it("en el periodo actual deshabilita Siguiente y deja Anterior como enlace", () => {
    renderNav(0);
    expect(screen.getByLabelText("Periodo siguiente")).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByLabelText("Periodo siguiente")).not.toHaveAttribute("href");
    const prev = screen.getByLabelText("Periodo anterior");
    expect(prev).toHaveAttribute("href", `/movimientos?period=${shiftPeriod(current, -1).start}`);
  });

  it("12 periodos atrás deshabilita Anterior", () => {
    renderNav(12);
    expect(screen.getByLabelText("Periodo anterior")).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByLabelText("Periodo anterior")).not.toHaveAttribute("href");
    expect(screen.getByLabelText("Periodo siguiente")).toHaveAttribute("href");
  });

  it("muestra la etiqueta del periodo", () => {
    renderNav(0);
    expect(screen.getByText("1–15 dic 2026")).toBeInTheDocument();
  });
});
