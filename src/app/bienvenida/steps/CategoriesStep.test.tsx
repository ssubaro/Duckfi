import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const next = vi.fn();
const skip = vi.fn();
vi.mock("../useWelcome", () => ({
  useWelcome: () => ({ step: 0, isLast: false, pending: false, error: null, next, skip }),
}));

const applyCategoryTemplate = vi.fn();
vi.mock("../actions", () => ({
  applyCategoryTemplate: (...a: unknown[]) => applyCategoryTemplate(...a),
}));

import { CategoriesStep } from "./CategoriesStep";

beforeEach(() => {
  next.mockReset().mockResolvedValue(undefined);
  skip.mockReset().mockResolvedValue(undefined);
  applyCategoryTemplate.mockReset().mockResolvedValue({ ok: true });
});

describe("CategoriesStep", () => {
  it("muestra las 4 plantillas como radios, Básica marcada y recomendada", () => {
    render(<CategoriesStep />);
    const radios = screen.getAllByRole("radio");
    expect(radios).toHaveLength(4);
    expect(screen.getByRole("radio", { name: /Básica/ })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: /Hogar y familia/ })).toHaveAttribute(
      "aria-checked",
      "false",
    );
    expect(screen.getAllByText("RECOMENDADA")).toHaveLength(1);
    expect(screen.getByText("La mayoría")).toBeInTheDocument();
    for (const r of radios) expect(r.className).toContain("min-h-11");
  });

  it("elegir Hogar y familia cambia la lista editable", () => {
    render(<CategoriesStep />);
    expect(screen.getByLabelText("Rubro de gasto 1")).toHaveValue("Comida");
    fireEvent.click(screen.getByRole("radio", { name: /Hogar y familia/ }));
    expect(screen.getByLabelText("Rubro de gasto 1")).toHaveValue("Súper");
    expect(screen.getByRole("radio", { name: /Hogar y familia/ })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(
      screen.getByText("Al cambiar de plantilla se reinician tus cambios"),
    ).toBeInTheDocument();
  });

  it("quita y renombra rubros; Otros queda fijo", async () => {
    render(<CategoriesStep />);
    fireEvent.click(screen.getByRole("button", { name: "Quitar Casa" }));
    expect(screen.queryByDisplayValue("Casa")).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Rubro de gasto 1"), { target: { value: "Despensa" } });
    expect(screen.getByDisplayValue("Despensa")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Quitar Otros" })).not.toBeInTheDocument();
    expect(screen.getByDisplayValue("Otros")).toHaveAttribute("readonly");

    fireEvent.click(screen.getByRole("button", { name: "CONFIRMAR" }));
    await waitFor(() => expect(next).toHaveBeenCalledTimes(1));
    expect(applyCategoryTemplate).toHaveBeenCalledWith({
      expenses: ["Despensa", "Transporte", "Salud", "Salidas", "Otros"],
      incomes: ["Sueldo", "Extras"],
    });
  });

  it("si la acción falla muestra el error y no avanza", async () => {
    applyCategoryTemplate.mockResolvedValue({ ok: false, error: "Revisa los nombres" });
    render(<CategoriesStep />);
    fireEvent.click(screen.getByRole("button", { name: "CONFIRMAR" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Revisa los nombres");
    expect(next).not.toHaveBeenCalled();
  });

  it("deshabilita CONFIRMAR mientras corre la acción", async () => {
    let resolve: (v: { ok: true }) => void = () => {};
    applyCategoryTemplate.mockReturnValue(new Promise((r) => (resolve = r)));
    render(<CategoriesStep />);
    const button = screen.getByRole("button", { name: "CONFIRMAR" });
    fireEvent.click(button);
    await waitFor(() => expect(button).toBeDisabled());
    fireEvent.click(button);
    expect(applyCategoryTemplate).toHaveBeenCalledTimes(1);
    resolve({ ok: true });
    await waitFor(() => expect(next).toHaveBeenCalled());
  });

  it.each(["Básica", "Hogar y familia", "Joven independiente"])(
    "%s: se pueden agregar rubros a los de la plantilla",
    async (title) => {
      render(<CategoriesStep />);
      fireEvent.click(screen.getByRole("radio", { name: title }));
      fireEvent.click(screen.getByRole("button", { name: "+ Agregar rubro de gasto" }));
      const added = screen.getByLabelText("Rubro de gasto 7");
      expect(added).toHaveFocus();
      fireEvent.change(added, { target: { value: "Mascotas" } });
      fireEvent.click(screen.getByRole("button", { name: "CONFIRMAR" }));
      await waitFor(() => expect(applyCategoryTemplate).toHaveBeenCalledTimes(1));
      const sent = applyCategoryTemplate.mock.calls[0]![0] as { expenses: string[] };
      expect(sent.expenses).toHaveLength(7);
      expect(sent.expenses).toContain("Mascotas");
    },
  );

  it("agrega hasta 12 gastos y al llegar explica el tope", () => {
    render(<CategoriesStep />);
    for (let i = 0; i < 6; i++) {
      fireEvent.click(screen.getByRole("button", { name: "+ Agregar rubro de gasto" }));
    }
    expect(screen.getAllByLabelText(/^Rubro de gasto/)).toHaveLength(12);
    expect(
      screen.queryByRole("button", { name: "+ Agregar rubro de gasto" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/Llegaste a 12 rubros/)).toBeInTheDocument();
  });

  it("escribir otros en un rubro nuevo avisa del repetido y deja corregirlo", () => {
    render(<CategoriesStep />);
    fireEvent.click(screen.getByRole("button", { name: "+ Agregar rubro de gasto" }));
    const added = screen.getByLabelText("Rubro de gasto 7");
    fireEvent.change(added, { target: { value: "otros" } });
    expect(screen.getByText("Hay rubros repetidos")).toBeInTheDocument();
    expect(added).not.toHaveAttribute("readonly");
    expect(screen.getByRole("button", { name: "Quitar otros" })).toBeInTheDocument();
  });

  it("agrega rubros de ingreso", async () => {
    render(<CategoriesStep />);
    fireEvent.click(screen.getByRole("button", { name: "+ Agregar rubro de ingreso" }));
    fireEvent.change(screen.getByLabelText("Rubro de ingreso 3"), { target: { value: "Renta" } });
    fireEvent.click(screen.getByRole("button", { name: "CONFIRMAR" }));
    await waitFor(() => expect(applyCategoryTemplate).toHaveBeenCalledTimes(1));
    expect(applyCategoryTemplate.mock.calls[0]![0]).toMatchObject({
      incomes: ["Sueldo", "Extras", "Renta"],
    });
  });

  it("Crear mis categorías: parte con Comida y Otros, agrega y valida nombres", async () => {
    render(<CategoriesStep />);
    fireEvent.click(screen.getByRole("radio", { name: /Crear mis categorías/ }));
    expect(screen.getByDisplayValue("Comida")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Otros")).toBeInTheDocument();

    for (let i = 0; i < 4; i++) {
      fireEvent.click(screen.getByRole("button", { name: "+ Agregar rubro de gasto" }));
    }
    expect(screen.getAllByLabelText(/^Rubro de gasto/)).toHaveLength(6);

    // Nombre vacío: bloquea y explica.
    const confirm = screen.getByRole("button", { name: "CONFIRMAR" });
    expect(confirm).toBeDisabled();
    expect(screen.getByText("Escribe un nombre para cada rubro")).toBeInTheDocument();

    // Repetido: bloquea.
    for (const [i, name] of ["Casa", "casa", "Salud", "Ropa"].entries()) {
      fireEvent.change(screen.getByLabelText(`Rubro de gasto ${i + 3}`), {
        target: { value: name },
      });
    }
    expect(screen.getByText("Hay rubros repetidos")).toBeInTheDocument();
    expect(confirm).toBeDisabled();
    expect(applyCategoryTemplate).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Rubro de gasto 4"), { target: { value: "Gym" } });
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);
    await waitFor(() => expect(applyCategoryTemplate).toHaveBeenCalled());
  });

  it("no pinta su propio SALTAR (lo pone el marco)", () => {
    render(<CategoriesStep />);
    expect(screen.queryByRole("button", { name: "SALTAR" })).not.toBeInTheDocument();
    expect(skip).not.toHaveBeenCalled();
  });
});
