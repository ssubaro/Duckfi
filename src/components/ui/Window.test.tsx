import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Window } from "./Window";

describe("Window", () => {
  it("muestra el título en la barra", () => {
    render(<Window title="resumen.dat">contenido</Window>);
    expect(screen.getByText("resumen.dat")).toBeInTheDocument();
    expect(screen.getByText("contenido")).toBeInTheDocument();
  });

  it("toda la barra es el botón: pulsarla llama onToggleMinimize y aria-expanded refleja !minimized", () => {
    const onToggle = vi.fn();
    render(
      <Window title="resumen.dat" minimized={false} onToggleMinimize={onToggle}>
        contenido
      </Window>,
    );
    const button = screen.getByRole("button", { name: "Minimizar resumen.dat" });
    expect(button).toHaveAttribute("aria-expanded", "true");
    // El título vive dentro del botón: pulsar el título equivale a pulsar la barra.
    fireEvent.click(screen.getByText("resumen.dat"));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it("con minimized no renderiza el contenido y aria-expanded es false", () => {
    render(
      <Window title="resumen.dat" minimized onToggleMinimize={() => {}}>
        contenido
      </Window>,
    );
    expect(screen.queryByText("contenido")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Restaurar resumen.dat" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("la variante principal usa --bar-primary y la secundaria --bar-secondary (con su anillo de foco)", () => {
    const { rerender } = render(<Window title="a.dat">x</Window>);
    let button = screen.getByRole("button");
    expect(button.className).toContain("bg-(--bar-primary)");
    expect(button.className).toContain("focus-visible:outline-(--bar-primary-ink)");
    rerender(
      <Window title="a.dat" variant="secondary">
        x
      </Window>,
    );
    button = screen.getByRole("button");
    expect(button.className).toContain("bg-(--bar-secondary)");
    expect(button.className).toContain("focus-visible:outline-(--bar-secondary-ink)");
  });

  it("muestra el aside a la derecha de la barra, dentro del botón", () => {
    render(
      <Window title="lun 1" aside="$1,200">
        x
      </Window>,
    );
    expect(screen.getByRole("button").textContent).toContain("$1,200");
  });

  it("sin control externo alterna su propio estado", () => {
    render(<Window title="graficas.exe">contenido</Window>);
    fireEvent.click(screen.getByRole("button", { name: /minimizar/i }));
    expect(screen.queryByText("contenido")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /restaurar/i }));
    expect(screen.getByText("contenido")).toBeInTheDocument();
  });
});
