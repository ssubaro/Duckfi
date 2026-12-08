import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("./actions", () => ({
  createCategory: vi.fn(),
  setCategoryArchived: vi.fn(),
  updateCategory: vi.fn(),
}));

import type { Category } from "@/lib/data/catalog";
import { CategoriesEditor } from "./CategoriesEditor";

const cat = (id: string, kind: string, color_index: number, archived = false): Category =>
  ({ id, name: id, kind, archived, color_index }) as unknown as Category;

const checkedColor = () =>
  within(screen.getByRole("radiogroup", { name: "Color" }))
    .getByRole("radio", { checked: true })
    .getAttribute("aria-label");

describe("CategoriesEditor", () => {
  it("el alta propone el primer color libre del mismo tipo", () => {
    render(
      <CategoriesEditor
        categories={[
          cat("Comida", "expense", 0),
          cat("Otros", "expense", 1),
          cat("Viejo", "expense", 2, true),
          cat("Sueldo", "income", 2),
        ]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "+ RUBRO" }));
    expect(checkedColor()).toBe("Color 3");

    fireEvent.click(screen.getByRole("radio", { name: "Ingreso" }));
    expect(checkedColor()).toBe("Color 1");
  });

  it("si la persona eligió color, cambiar el tipo no lo pisa", () => {
    render(<CategoriesEditor categories={[cat("Comida", "expense", 0)]} />);
    fireEvent.click(screen.getByRole("button", { name: "+ RUBRO" }));
    fireEvent.click(screen.getByRole("radio", { name: "Color 5" }));
    fireEvent.click(screen.getByRole("radio", { name: "Ingreso" }));
    expect(checkedColor()).toBe("Color 5");
  });

  it("editar conserva el color actual", () => {
    render(<CategoriesEditor categories={[cat("Comida", "expense", 4)]} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar Comida" }));
    expect(checkedColor()).toBe("Color 5");
  });
});
