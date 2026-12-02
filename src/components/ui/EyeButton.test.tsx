import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/prefs-actions", () => ({ togglePrivacy: vi.fn() }));

import { EyeButton } from "./EyeButton";

describe("EyeButton", () => {
  it("con montos ocultos: aria-pressed=false y 'Mostrar montos'", () => {
    render(<EyeButton hidden />);
    const button = screen.getByRole("button", { name: "Mostrar montos" });
    expect(button).toHaveAttribute("aria-pressed", "false");
    expect(button).toHaveAttribute("type", "submit");
    expect(button.closest("form")).not.toBeNull();
  });

  it("con montos visibles: aria-pressed=true y 'Ocultar montos'", () => {
    render(<EyeButton hidden={false} />);
    expect(screen.getByRole("button", { name: "Ocultar montos" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("es redondo de 44 px", () => {
    render(<EyeButton hidden />);
    const cls = screen.getByRole("button").className;
    expect(cls).toContain("rounded-full");
    expect(cls).toContain("size-11");
  });
});
