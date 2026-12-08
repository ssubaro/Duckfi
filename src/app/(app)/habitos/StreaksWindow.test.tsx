import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StreaksWindow } from "./StreaksWindow";

describe("StreaksWindow", () => {
  it("tres celdas: racha actual, récord y vs. mes anterior", () => {
    render(<StreaksWindow current={21} best={31} delta={8} />);
    const region = screen.getByRole("region", { name: "rachas.dat" });
    expect(region).toHaveTextContent("Racha actual21");
    expect(region).toHaveTextContent("Récord31");
    expect(region).toHaveTextContent("vs. mes ant.+8%");
  });

  it("sin comparación muestra —", () => {
    render(<StreaksWindow current={0} best={0} delta={null} />);
    expect(screen.getByRole("region", { name: "rachas.dat" })).toHaveTextContent("vs. mes ant.—");
  });
});
