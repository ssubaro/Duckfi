import { fireEvent, render, screen } from "@testing-library/react";
import Link from "next/link";
import { describe, expect, it, vi } from "vitest";
import { Window } from "./Window";

const GRIP_ATTRIBUTES = {
  role: "button",
  tabIndex: 0,
  "aria-disabled": false,
  "aria-pressed": undefined,
  "aria-roledescription": "ventana movible",
  "aria-describedby": "instrucciones",
};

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
  it("con dragHandle: el ⠿ es un botón hermano a la izquierda y la barra sigue alternando", () => {
    const onToggle = vi.fn();
    const onKeyDown = vi.fn();
    render(
      <Window
        title="graficas.exe"
        minimized={false}
        onToggleMinimize={onToggle}
        dragHandle={{
          label: "Mover graficas.exe",
          attributes: {
            role: "button",
            tabIndex: 0,
            "aria-disabled": false,
            "aria-pressed": undefined,
            "aria-roledescription": "ventana movible",
            "aria-describedby": "instrucciones",
          },
          listeners: { onKeyDown },
        }}
      >
        contenido
      </Window>,
    );
    const handle = screen.getByRole("button", { name: "Mover graficas.exe" });
    const toggle = screen.getByRole("button", { name: "Minimizar graficas.exe" });
    // Hermanos (no anidados): un botón dentro de otro es HTML inválido.
    expect(toggle).not.toContainElement(handle);
    expect(handle.parentElement).toBe(toggle.parentElement);
    expect(handle.compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(handle.className).toContain("w-8");
    expect(handle.className).toContain("h-full");
    expect(handle).toHaveAttribute("aria-roledescription", "ventana movible");
    fireEvent.keyDown(handle, { key: " " });
    expect(onKeyDown).toHaveBeenCalledTimes(1);
    // Pulsar el asa no minimiza.
    fireEvent.click(handle);
    expect(onToggle).not.toHaveBeenCalled();
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(toggle);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it("con dragHandle la barra mide 32 px (h-8, línea incluida) abierta y minimizada", () => {
    const dragHandle = {
      label: "Mover graficas.exe",
      attributes: {
        role: "button",
        tabIndex: 0,
        "aria-disabled": false,
        "aria-pressed": undefined,
        "aria-roledescription": "ventana movible",
        "aria-describedby": "instrucciones",
      },
      listeners: undefined,
    };
    const { rerender } = render(
      <Window title="graficas.exe" minimized={false} dragHandle={dragHandle}>
        x
      </Window>,
    );
    let bar = screen.getByRole("button", { name: "Mover graficas.exe" }).parentElement!;
    expect(bar.className).toContain("h-8");
    expect(bar.className).toContain("border-b-2");
    expect(screen.getByRole("button", { name: "Minimizar graficas.exe" }).className).toContain(
      "h-full",
    );
    rerender(
      <Window title="graficas.exe" minimized dragHandle={dragHandle}>
        x
      </Window>,
    );
    bar = screen.getByRole("button", { name: "Mover graficas.exe" }).parentElement!;
    expect(bar.className).toContain("h-8");
    expect(bar.className).not.toContain("border-b-2");
  });

  it("con dragHandle la barra recibe barListeners (sin onKeyDown) y evita la selección táctil", () => {
    const onToggle = vi.fn();
    const onTouchStart = vi.fn();
    const onKeyDown = vi.fn();
    render(
      <Window
        title="graficas.exe"
        minimized={false}
        onToggleMinimize={onToggle}
        dragHandle={{
          label: "Mover graficas.exe",
          attributes: GRIP_ATTRIBUTES,
          listeners: undefined,
          barListeners: { onTouchStart, onKeyDown },
        }}
      >
        x
      </Window>,
    );
    const toggle = screen.getByRole("button", { name: "Minimizar graficas.exe" });
    for (const cls of ["touch-manipulation", "select-none", "[-webkit-touch-callout:none]"]) {
      expect(toggle.className).toContain(cls);
    }
    fireEvent.touchStart(toggle, { touches: [{ clientX: 1, clientY: 1 }] });
    expect(onTouchStart).toHaveBeenCalledTimes(1);
    // Space y Enter en la barra siguen siendo "minimizar": el teclado mueve desde el asa.
    fireEvent.keyDown(toggle, { key: " ", code: "Space" });
    expect(onKeyDown).not.toHaveBeenCalled();
    fireEvent.click(toggle);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it("con dragHandle.shouldIgnoreClick() en true el clic de la barra no alterna", () => {
    const onToggle = vi.fn();
    render(
      <Window
        title="graficas.exe"
        minimized={false}
        onToggleMinimize={onToggle}
        dragHandle={{
          label: "Mover graficas.exe",
          attributes: GRIP_ATTRIBUTES,
          listeners: undefined,
          shouldIgnoreClick: () => true,
        }}
      >
        x
      </Window>,
    );
    const toggle = screen.getByRole("button", { name: "Minimizar graficas.exe" });
    fireEvent.click(toggle);
    expect(onToggle).not.toHaveBeenCalled();
    expect(toggle).toHaveAttribute("aria-expanded", "true");
  });

  it("sin dragHandle no hay botón Mover", () => {
    render(<Window title="graficas.exe">x</Window>);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /mover/i })).not.toBeInTheDocument();
  });

  it("con collapsible={false} la barra es un div de 32 px sin botón Minimizar y muestra el aside enlace", () => {
    render(
      <Window
        title="presupuestos.txt"
        collapsible={false}
        aside={
          <Link href="/metas/presupuestos" aria-label="Editar presupuestos">
            editar ›
          </Link>
        }
      >
        contenido
      </Window>,
    );
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByText("⠿")).not.toBeInTheDocument();
    expect(screen.queryByText("_")).not.toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Editar presupuestos" });
    expect(link).toHaveAttribute("href", "/metas/presupuestos");
    const bar = screen.getByText("presupuestos.txt").parentElement!;
    expect(bar.tagName).toBe("DIV");
    expect(bar.className).toContain("h-8");
    expect(bar.className).toContain("bg-(--bar-primary)");
    expect(bar).not.toHaveAttribute("aria-expanded");
    expect(bar).toContainElement(link);
    expect(screen.getByText("contenido")).toBeInTheDocument();
  });

  it("con collapsible={false} el cuerpo se ve aunque llegue minimized", () => {
    render(
      <Window title="metas.exe" variant="secondary" collapsible={false} minimized aside="$1,200">
        contenido
      </Window>,
    );
    expect(screen.getByText("contenido")).toBeInTheDocument();
    expect(screen.getByText("$1,200")).toBeInTheDocument();
    expect(screen.getByText("metas.exe").parentElement!.className).toContain(
      "bg-(--bar-secondary)",
    );
  });
});
