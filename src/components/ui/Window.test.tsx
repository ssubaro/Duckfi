import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Window } from "./Window";

describe("Window", () => {
  it("muestra el título en la barra", () => {
    render(<Window title="resumen.dat">contenido</Window>);
    expect(screen.getByText("resumen.dat")).toBeInTheDocument();
    expect(screen.getByText("contenido")).toBeInTheDocument();
  });

  it("al pulsar minimizar llama onToggleMinimize y aria-expanded refleja !minimized", () => {
    const onToggle = vi.fn();
    render(
      <Window title="resumen.dat" minimized={false} onToggleMinimize={onToggle}>
        contenido
      </Window>,
    );
    const button = screen.getByRole("button", { name: /minimizar/i });
    expect(button).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(button);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it("con minimized no renderiza el contenido y aria-expanded es false", () => {
    render(
      <Window title="resumen.dat" minimized onToggleMinimize={() => {}}>
        contenido
      </Window>,
    );
    expect(screen.queryByText("contenido")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /restaurar/i })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });

  it("el botón de minimizar usa un anillo de foco con --bar-primary-ink (visible sobre la barra)", () => {
    render(<Window title="resumen.dat">contenido</Window>);
    const button = screen.getByRole("button", { name: /minimizar/i });
    expect(button.className).toContain("focus-visible:outline-(--bar-primary-ink)");
  });

  it("sin control externo alterna su propio estado", () => {
    render(<Window title="graficas.exe">contenido</Window>);
    fireEvent.click(screen.getByRole("button", { name: /minimizar/i }));
    expect(screen.queryByText("contenido")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /restaurar/i }));
    expect(screen.getByText("contenido")).toBeInTheDocument();
  });
});
