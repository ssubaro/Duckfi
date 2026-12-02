import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PixelNumber } from "./PixelNumber";

describe("PixelNumber", () => {
  it("formatea centavos como MXN", () => {
    render(<PixelNumber cents={14550} />);
    expect(screen.getByText("$145.50")).toBeInTheDocument();
  });

  it("acepta bigint", () => {
    render(<PixelNumber cents={123456n} />);
    expect(screen.getByText("$1,234.56")).toBeInTheDocument();
  });

  it("hidden muestra $■■■■ con aria-label 'Monto oculto'", () => {
    render(<PixelNumber cents={14550} hidden />);
    const el = screen.getByLabelText("Monto oculto");
    expect(el).toHaveTextContent("$■■■■");
    expect(screen.queryByText("$145.50")).not.toBeInTheDocument();
  });

  it("tone='expense' usa el color --expense", () => {
    render(<PixelNumber cents={14550} tone="expense" />);
    const el = screen.getByText("$145.50");
    expect(el).toHaveAttribute("data-tone", "expense");
    expect(el.className).toContain("text-(--expense)");
  });
});
