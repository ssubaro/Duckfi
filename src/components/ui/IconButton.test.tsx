import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { IconButton } from "./IconButton";

describe("IconButton", () => {
  it("con onClick es un botón con nombre accesible", () => {
    const onClick = vi.fn();
    render(
      <IconButton label="Mostrar montos" shape="round" onClick={onClick}>
        o
      </IconButton>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Mostrar montos" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("con href es un enlace", () => {
    render(
      <IconButton label="Volver" shape="square" href="/ajustes">
        x
      </IconButton>,
    );
    expect(screen.getByRole("link", { name: "Volver" })).toHaveAttribute("href", "/ajustes");
  });

  it("round usa radio completo y square no; ambos de 44 px con borde 2 px", () => {
    const { rerender } = render(
      <IconButton label="a" shape="round" onClick={() => {}}>
        x
      </IconButton>,
    );
    expect(screen.getByRole("button").className).toContain("rounded-full");
    expect(screen.getByRole("button").className).toContain("size-11");
    expect(screen.getByRole("button").className).toContain("border-2");
    rerender(
      <IconButton label="a" shape="square" onClick={() => {}}>
        x
      </IconButton>,
    );
    expect(screen.getByRole("button").className).not.toContain("rounded-full");
  });
});
