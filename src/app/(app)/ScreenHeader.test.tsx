import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ScreenHeader } from "./ScreenHeader";

describe("ScreenHeader", () => {
  it("muestra el título y Ajustes, sin el pato", () => {
    render(<ScreenHeader title="Metas" />);
    expect(screen.getByRole("heading", { name: "Metas" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ajustes" })).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "Pato de Duckfi" })).not.toBeInTheDocument();
  });

  it("pone las acciones después del engrane (Ajustes, ojo, tema)", () => {
    const { container } = render(
      <ScreenHeader
        title="Movimientos"
        actions={
          <>
            <button type="button">Ocultar montos</button>
            <button type="button">Cambiar a modo oscuro</button>
          </>
        }
      />,
    );
    const names = Array.from(container.querySelectorAll("a, button")).map(
      (el) => el.getAttribute("aria-label") ?? el.textContent,
    );
    expect(names).toEqual(["Ajustes", "Ocultar montos", "Cambiar a modo oscuro"]);
  });
});
