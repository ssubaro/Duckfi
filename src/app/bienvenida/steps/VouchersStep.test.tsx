import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const next = vi.fn();
const skip = vi.fn();
vi.mock("../useWelcome", () => ({
  useWelcome: () => ({ step: 2, isLast: false, pending: false, error: null, next, skip }),
}));

const createAccount = vi.fn();
vi.mock("../../(app)/ajustes/actions", () => ({
  createAccount: (...a: unknown[]) => createAccount(...a),
}));

import { VouchersStep } from "./VouchersStep";

const FOOD = "11111111-1111-4111-8111-111111111111";
const TRANSPORT = "22222222-2222-4222-8222-222222222222";
const HOME = "33333333-3333-4333-8333-333333333333";
const categories = [
  { id: FOOD, name: "Comida" },
  { id: TRANSPORT, name: "Transporte" },
  { id: HOME, name: "Casa" },
];

function setup(defaults = [FOOD]) {
  return render(<VouchersStep expenseCategories={categories} defaultCategoryIds={defaults} />);
}
const yes = () => fireEvent.click(screen.getByRole("button", { name: "SÍ" }));
const fill = (amount: string, day: string) => {
  fireEvent.change(screen.getByLabelText("Monto mensual"), { target: { value: amount } });
  fireEvent.change(screen.getByLabelText("Día de renovación"), { target: { value: day } });
};
const save = () => fireEvent.click(screen.getByRole("button", { name: "GUARDAR VALES" }));

beforeEach(() => {
  next.mockReset().mockResolvedValue(undefined);
  skip.mockReset().mockResolvedValue(undefined);
  createAccount.mockReset().mockResolvedValue({ ok: true });
});

describe("VouchersStep", () => {
  it("pregunta primero y no muestra el formulario", () => {
    setup();
    expect(screen.getByText("¿Recibes vales de despensa?")).toBeInTheDocument();
    expect(screen.queryByLabelText("Monto mensual")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "SÍ" }).className).toContain("min-h-11");
    expect(screen.getByRole("button", { name: "NO" }).className).toContain("min-h-11");
  });

  it("NO equivale a saltar y no crea nada", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: "NO" }));
    expect(skip).toHaveBeenCalledTimes(1);
    expect(createAccount).not.toHaveBeenCalled();
  });

  it("SÍ muestra monto, día y rubros con los de defaultCategoryIds marcados", () => {
    setup();
    yes();
    expect(screen.getByLabelText("Monto mensual")).toHaveAttribute("inputmode", "decimal");
    expect(screen.getByRole("checkbox", { name: "Comida" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Transporte" })).not.toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Casa" })).not.toBeChecked();
  });

  it("guarda la cuenta Vales y avanza", async () => {
    setup();
    yes();
    fill("1130", "17");
    fireEvent.click(screen.getByRole("checkbox", { name: "Casa" }));
    save();
    await waitFor(() => expect(next).toHaveBeenCalledTimes(1));
    expect(createAccount).toHaveBeenCalledWith({
      name: "Vales",
      type: "voucher",
      categoryIds: [FOOD, HOME],
      monthlyAmount: "1130",
      renewalDay: "17",
    });
  });

  it("acepta los días 29 a 31", async () => {
    setup();
    yes();
    fill("1130", "30");
    save();
    await waitFor(() => expect(createAccount).toHaveBeenCalledTimes(1));
    expect(createAccount.mock.calls[0]![0]).toMatchObject({ renewalDay: "30" });
  });

  it("día 32 da error sin llamar la acción", async () => {
    setup();
    yes();
    fill("1130", "32");
    save();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "El día de renovación va del 1 al 31",
    );
    expect(createAccount).not.toHaveBeenCalled();
  });

  it("sin rubros marcados pide elegir uno", async () => {
    setup([]);
    yes();
    fill("1130", "10");
    save();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Elige al menos un rubro para los vales",
    );
    expect(createAccount).not.toHaveBeenCalled();
  });

  it("error de la acción: se muestra y no avanza", async () => {
    createAccount.mockResolvedValue({ ok: false, error: "Escribe el monto mensual de los vales" });
    setup();
    yes();
    fill("", "10");
    save();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Escribe el monto mensual de los vales",
    );
    expect(next).not.toHaveBeenCalled();
  });

  it("si avanzar falla tras guardar, no crea otra cuenta Vales: solo reintenta avanzar", async () => {
    next.mockRejectedValueOnce(new Error("red"));
    setup();
    yes();
    fill("1130", "17");
    save();
    const retry = await screen.findByRole("button", { name: "CONTINUAR" });
    fireEvent.click(retry);
    await waitFor(() => expect(next).toHaveBeenCalledTimes(2));
    expect(createAccount).toHaveBeenCalledTimes(1);
  });

  it("vales ya creados (recargó a mitad): solo CONTINUAR", () => {
    render(
      <VouchersStep expenseCategories={categories} defaultCategoryIds={[FOOD]} alreadySaved />,
    );
    expect(screen.queryByRole("button", { name: "SÍ" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "CONTINUAR" }));
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("las casillas miden al menos 44 px", () => {
    setup();
    yes();
    for (const box of screen.getAllByRole("checkbox")) {
      expect(box.closest("label")?.className).toContain("min-h-11");
    }
  });

  it("no pinta su propio SALTAR (lo pone el marco)", () => {
    setup();
    expect(screen.queryByRole("button", { name: "SALTAR" })).not.toBeInTheDocument();
  });
});
