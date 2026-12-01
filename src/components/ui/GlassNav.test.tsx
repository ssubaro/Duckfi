import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GlassNav } from "./GlassNav";

const nav = vi.hoisted(() => ({ pathname: "/movimientos" }));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.pathname,
}));

const items = [
  { href: "/", label: "Inicio" },
  { href: "/movimientos", label: "Movs" },
  { href: "/habitos", label: "Hábitos" },
  { href: "/metas", label: "Metas" },
];
const fab = { href: "/nuevo", label: "Nuevo movimiento" };

describe("GlassNav", () => {
  afterEach(() => {
    nav.pathname = "/movimientos";
  });

  it("marca con aria-current='page' el enlace de la ruta actual", () => {
    render(<GlassNav items={items} fab={fab} />);
    expect(screen.getByRole("link", { name: /movs/i })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: /inicio/i })).not.toHaveAttribute("aria-current");
  });

  it("una subruta marca su sección y no INICIO", () => {
    nav.pathname = "/movimientos/abc";
    render(<GlassNav items={items} fab={fab} />);
    expect(screen.getByRole("link", { name: /movs/i })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: /inicio/i })).not.toHaveAttribute("aria-current");
  });

  it("es una navegación etiquetada", () => {
    render(<GlassNav items={items} fab={fab} />);
    expect(screen.getByRole("navigation", { name: /principal/i })).toBeInTheDocument();
  });

  it("el FAB es un enlace con aria-label y queda en el centro", () => {
    render(<GlassNav items={items} fab={fab} />);
    const links = screen.getAllByRole("link");
    expect(links).toHaveLength(5);
    expect(links[2]).toHaveAccessibleName("Nuevo movimiento");
    expect(links[2]).toHaveAttribute("href", "/nuevo");
  });

  it("el FAB usa touch-manipulation", () => {
    render(<GlassNav items={items} fab={fab} />);
    expect(screen.getByRole("link", { name: "Nuevo movimiento" })).toHaveClass(
      "touch-manipulation",
    );
  });

  it("deja la píldora sobre el indicador de inicio (safe area)", () => {
    render(<GlassNav items={items} fab={fab} />);
    expect(screen.getByRole("navigation").className).toContain("env(safe-area-inset-bottom)");
  });
});
