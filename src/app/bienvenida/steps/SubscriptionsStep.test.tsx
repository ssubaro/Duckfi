import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const next = vi.fn();
const skip = vi.fn();
vi.mock("../useWelcome", () => ({
  useWelcome: () => ({ step: 4, isLast: false, pending: false, error: null, next, skip }),
}));

const savePayment = vi.fn();
vi.mock("../../(app)/ajustes/pagos/actions", () => ({
  savePayment: (id: unknown, i: unknown) => savePayment(id, i),
}));

import { SubscriptionsStep } from "./SubscriptionsStep";

const CASH = "22222222-2222-4222-8222-222222222222";
const CARD = "11111111-1111-4111-8111-111111111111";
const SUBS = "77777777-7777-4777-8777-777777777777";
const OTROS = "44444444-4444-4444-8444-444444444444";

function renderStep() {
  return render(
    <SubscriptionsStep
      accounts={[
        { id: CASH, name: "Efectivo" },
        { id: CARD, name: "Banco Ejemplo" },
      ]}
      expenseCategories={[
        { id: SUBS, name: "Suscripciones" },
        { id: OTROS, name: "Otros" },
      ]}
      defaultCategoryId={SUBS}
    />,
  );
}

function fill(name: string, amount = "199", day = "10") {
  fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: name } });
  fireEvent.change(screen.getByLabelText("Monto"), { target: { value: amount } });
  fireEvent.change(screen.getByLabelText("Día de cobro"), { target: { value: day } });
}

const save = () => fireEvent.click(screen.getByRole("button", { name: "GUARDAR" }));

beforeEach(() => {
  next.mockReset().mockResolvedValue(undefined);
  skip.mockReset().mockResolvedValue(undefined);
  savePayment.mockReset().mockResolvedValue({ ok: true });
});

describe("SubscriptionsStep", () => {
  it("muestra los 6 chips (≥ 44 px) y tocar uno rellena el nombre", () => {
    renderStep();
    for (const n of ["Netflix", "Spotify", "Disney+", "Amazon Prime", "Gimnasio", "Teléfono"]) {
      expect(screen.getByRole("button", { name: `Agregar ${n}` }).className).toContain("min-h-11");
    }
    fireEvent.click(screen.getByRole("button", { name: "Agregar Netflix" }));
    expect(screen.getByLabelText("Nombre")).toHaveValue("Netflix");
    expect(screen.getByLabelText("Rubro")).toHaveValue(SUBS);
  });

  it("guarda la suscripción en modo automático", async () => {
    renderStep();
    fireEvent.click(screen.getByRole("button", { name: "Agregar Netflix" }));
    fill("Netflix");
    save();
    await waitFor(() => expect(savePayment).toHaveBeenCalledTimes(1));
    expect(savePayment).toHaveBeenCalledWith(null, {
      type: "subscription",
      kind: "expense",
      name: "Netflix",
      amount: "199",
      days: [10],
      mode: "auto",
      accountId: CASH,
      categoryId: SUBS,
    });
  });

  it("al guardar la lista muestra nombre y día sin monto, y el chip usado desaparece", async () => {
    renderStep();
    fill("Netflix");
    save();
    expect(await screen.findByText("Ya agregadas")).toBeInTheDocument();
    expect(screen.getByText("Netflix")).toBeInTheDocument();
    expect(screen.getByText("Día 10")).toBeInTheDocument();
    expect(screen.queryByText(/199/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Agregar Netflix" })).toBeNull();
    expect(screen.getByRole("button", { name: "Agregar Spotify" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "+ OTRA" }));
    expect(screen.getByLabelText("Nombre")).toHaveValue("");
  });

  it("error en role=alert, sin avanzar ni listar", async () => {
    savePayment.mockResolvedValue({ ok: false, error: "El monto debe ser mayor a 0" });
    renderStep();
    fill("Netflix", "0");
    save();
    expect(await screen.findByRole("alert")).toHaveTextContent("El monto debe ser mayor a 0");
    expect(screen.queryByText("Ya agregadas")).toBeNull();
    expect(next).not.toHaveBeenCalled();
  });

  it("un doble toque guarda una sola vez", async () => {
    let resolve!: (v: { ok: true }) => void;
    savePayment.mockReturnValue(new Promise((r) => (resolve = r)));
    renderStep();
    fill("Netflix");
    const button = screen.getByRole("button", { name: "GUARDAR" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(button).toBeDisabled();
    resolve({ ok: true });
    await screen.findByText("Ya agregadas");
    expect(savePayment).toHaveBeenCalledTimes(1);
  });

  it("LISTO avanza si no hay nada sin guardar", async () => {
    renderStep();
    fill("Netflix");
    save();
    await screen.findByText("Ya agregadas");
    fireEvent.click(screen.getByRole("button", { name: "LISTO" }));
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("LISTO con el formulario vacío también avanza", () => {
    renderStep();
    fireEvent.click(screen.getByRole("button", { name: "LISTO" }));
    expect(next).toHaveBeenCalledTimes(1);
    expect(savePayment).not.toHaveBeenCalled();
  });

  it("LISTO con datos sin guardar pide guardar o descartar", () => {
    renderStep();
    fill("Netflix");
    fireEvent.click(screen.getByRole("button", { name: "LISTO" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Tienes una suscripción sin guardar");
    expect(next).not.toHaveBeenCalled();
    expect(savePayment).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "DESCARTAR" }));
    expect(screen.getByLabelText("Nombre")).toHaveValue("");
    fireEvent.click(screen.getByRole("button", { name: "LISTO" }));
    expect(next).toHaveBeenCalledTimes(1);
  });
});
