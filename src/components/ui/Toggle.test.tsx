import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Toggle } from "./Toggle";

describe("Toggle", () => {
  it("es un switch con aria-checked", () => {
    render(<Toggle checked label="Modo privado" onChange={() => {}} />);
    expect(screen.getByRole("switch", { name: /modo privado/i })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  it("al pulsar llama onChange con el valor contrario", () => {
    const onChange = vi.fn();
    render(<Toggle checked={false} label="Modo privado" onChange={onChange} />);
    fireEvent.click(screen.getByRole("switch"));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("muestra la descripción y la asocia al switch", () => {
    render(<Toggle checked label="Avisos" description="Cada mañana" onChange={() => {}} />);
    expect(screen.getByText("Cada mañana")).toBeInTheDocument();
    expect(screen.getByRole("switch")).toHaveAccessibleDescription("Cada mañana");
  });
});
