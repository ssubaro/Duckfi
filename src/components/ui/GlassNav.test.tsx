import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { GlassNav } from "./GlassNav";

vi.mock("next/navigation", () => ({
  usePathname: () => "/movimientos",
}));

const items = [
  { href: "/", label: "Inicio", icon: <span>I</span> },
  { href: "/movimientos", label: "Movimientos", icon: <span>M</span> },
  { href: "/habitos", label: "Hábitos", icon: <span>H</span> },
];

describe("GlassNav", () => {
  it("marca con aria-current='page' el enlace de la ruta actual", () => {
    render(<GlassNav items={items} />);
    expect(screen.getByRole("link", { name: /movimientos/i })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: /inicio/i })).not.toHaveAttribute("aria-current");
  });

  it("es una navegación etiquetada", () => {
    render(<GlassNav items={items} />);
    expect(screen.getByRole("navigation", { name: /principal/i })).toBeInTheDocument();
  });
});
