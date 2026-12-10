import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const next = vi.fn();
const skip = vi.fn();
vi.mock("../useWelcome", () => ({
  useWelcome: () => ({ step: 3, isLast: false, pending: false, error: null, next, skip }),
}));

const ensureWelcomeAccount = vi.fn();
vi.mock("../actions", () => ({
  ensureWelcomeAccount: (i: unknown) => ensureWelcomeAccount(i),
}));

const savePayment = vi.fn();
vi.mock("../../(app)/ajustes/pagos/actions", () => ({
  savePayment: (id: unknown, i: unknown) => savePayment(id, i),
}));

import { InstallmentsStep } from "./InstallmentsStep";

const CARD = "11111111-1111-4111-8111-111111111111";
const CASH = "22222222-2222-4222-8222-222222222222";
const VOUCHER = "33333333-3333-4333-8333-333333333333";
const OTROS = "44444444-4444-4444-8444-444444444444";
const FOOD = "55555555-5555-4555-8555-555555555555";
const NEW_CARD = "66666666-6666-4666-8666-666666666666";

const withCard = [
  { id: CASH, name: "Efectivo", type: "cash" },
  { id: CARD, name: "Banco Ejemplo", type: "credit" },
  { id: VOUCHER, name: "Edenred", type: "voucher" },
];
const noCard = [
  { id: CASH, name: "Efectivo", type: "cash" },
  { id: VOUCHER, name: "Edenred", type: "voucher" },
];
const categories = [
  { id: FOOD, name: "Comida" },
  { id: OTROS, name: "Otros" },
];

function renderStep(accounts = withCard) {
  return render(
    <InstallmentsStep
      accounts={accounts}
      expenseCategories={categories}
      defaultCategoryId={OTROS}
    />,
  );
}

function openForm() {
  fireEvent.click(screen.getByRole("button", { name: "SÍ" }));
}

function fill(over: Partial<Record<string, string>> = {}) {
  const v = { name: "Laptop", total: "12000", months: "12", paid: "3", day: "15", ...over };
  fireEvent.change(screen.getByLabelText("¿Qué compraste?"), { target: { value: v.name } });
  fireEvent.change(screen.getByLabelText("Total de la compra"), { target: { value: v.total } });
  fireEvent.change(screen.getByLabelText("Meses"), { target: { value: v.months } });
  fireEvent.change(screen.getByLabelText("Pagos ya hechos"), { target: { value: v.paid } });
  fireEvent.change(screen.getByLabelText("Día de pago"), { target: { value: v.day } });
}

const save = () => fireEvent.click(screen.getByRole("button", { name: "GUARDAR COMPRA" }));

beforeEach(() => {
  next.mockReset().mockResolvedValue(undefined);
  skip.mockReset().mockResolvedValue(undefined);
  savePayment.mockReset().mockResolvedValue({ ok: true });
  ensureWelcomeAccount.mockReset().mockResolvedValue({ ok: true, accountId: NEW_CARD });
});

describe("InstallmentsStep", () => {
  it("pregunta SÍ / NO y NO salta", () => {
    renderStep();
    expect(screen.getByText("¿Tienes compras a meses sin intereses?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "NO" }));
    expect(skip).toHaveBeenCalledTimes(1);
    expect(savePayment).not.toHaveBeenCalled();
  });

  it("SÍ muestra el formulario con el aviso exacto y sin vales entre las tarjetas", () => {
    renderStep();
    openForm();
    expect(screen.getByText("Ojo:")).toBeInTheDocument();
    expect(
      screen.getByText(/tu banco puede mostrar menos saldo disponible en la tarjeta\./),
    ).toHaveTextContent(
      "Ojo: tu banco puede mostrar menos saldo disponible en la tarjeta. Aparta el total de la compra aunque aquí solo cuente el pago de cada mes.",
    );
    const options = screen.getAllByRole("option").map((o) => o.textContent);
    expect(options).toContain("Banco Ejemplo");
    expect(options).toContain("Efectivo");
    expect(options).not.toContain("Edenred");
    expect(options).not.toContain("Tarjeta de crédito (nueva)");
    expect(screen.getByLabelText("Rubro")).toHaveValue(OTROS);
    expect(screen.getByRole("button", { name: "GUARDAR COMPRA" }).className).toContain("min-h-11");
  });

  it("guarda la compra con el bloque installments", async () => {
    renderStep();
    openForm();
    fill();
    save();
    await waitFor(() => expect(savePayment).toHaveBeenCalledTimes(1));
    expect(savePayment).toHaveBeenCalledWith(null, {
      type: "installment",
      kind: "expense",
      name: "Laptop",
      amount: "",
      days: [15],
      mode: "auto",
      accountId: CARD,
      categoryId: OTROS,
      installments: { months: 12, alreadyPaid: 3, total: "12000" },
    });
    expect(ensureWelcomeAccount).not.toHaveBeenCalled();
  });

  it("lista lo agregado sin montos y deja agregar otra", async () => {
    renderStep();
    openForm();
    fill();
    save();
    expect(await screen.findByText("Ya agregadas")).toBeInTheDocument();
    expect(screen.getByText("Laptop")).toBeInTheDocument();
    expect(screen.getByText("Pago 4 de 12")).toBeInTheDocument();
    expect(screen.queryByText(/12,?000/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "+ OTRA COMPRA" }));
    expect(screen.getByLabelText("¿Qué compraste?")).toHaveValue("");
  });

  it("sin tarjeta ofrece la nueva y la crea una sola vez para dos compras", async () => {
    renderStep(noCard);
    openForm();
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toContain(
      "Tarjeta de crédito (nueva)",
    );
    fireEvent.change(screen.getByLabelText("Tarjeta"), { target: { value: "__new_card__" } });
    fill();
    save();
    await screen.findByText("Ya agregadas");
    expect(ensureWelcomeAccount).toHaveBeenCalledWith({
      name: "Tarjeta de crédito",
      type: "credit",
    });
    expect(savePayment.mock.calls[0]![1]).toMatchObject({ accountId: NEW_CARD });

    fireEvent.click(screen.getByRole("button", { name: "+ OTRA COMPRA" }));
    fireEvent.change(screen.getByLabelText("Tarjeta"), { target: { value: "__new_card__" } });
    fill({ name: "Celular" });
    save();
    await waitFor(() => expect(savePayment).toHaveBeenCalledTimes(2));
    expect(ensureWelcomeAccount).toHaveBeenCalledTimes(1);
    expect(savePayment.mock.calls[1]![1]).toMatchObject({ accountId: NEW_CARD });
  });

  it("muestra el error de la acción en role=alert y conserva el formulario", async () => {
    savePayment.mockResolvedValue({
      ok: false,
      error: "Los pagos hechos deben ser menos que los meses",
    });
    renderStep();
    openForm();
    fill({ paid: "12" });
    save();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Los pagos hechos deben ser menos que los meses",
    );
    expect(screen.getByLabelText("¿Qué compraste?")).toHaveValue("Laptop");
    expect(screen.queryByText("Ya agregadas")).toBeNull();
  });

  it("error al crear la tarjeta nueva no guarda el pago", async () => {
    ensureWelcomeAccount.mockResolvedValue({
      ok: false,
      error: "No se pudo guardar. Intenta de nuevo.",
    });
    renderStep(noCard);
    openForm();
    fireEvent.change(screen.getByLabelText("Tarjeta"), { target: { value: "__new_card__" } });
    fill();
    save();
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo guardar");
    expect(savePayment).not.toHaveBeenCalled();
  });

  it("un doble toque guarda una sola vez y deshabilita el botón", async () => {
    let resolve!: (v: { ok: true }) => void;
    savePayment.mockReturnValue(new Promise((r) => (resolve = r)));
    renderStep();
    openForm();
    fill();
    const button = screen.getByRole("button", { name: "GUARDAR COMPRA" });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(button).toBeDisabled();
    resolve({ ok: true });
    await screen.findByText("Ya agregadas");
    expect(savePayment).toHaveBeenCalledTimes(1);
  });

  it("LISTO avanza cuando no hay nada sin guardar", async () => {
    renderStep();
    openForm();
    fill();
    save();
    await screen.findByText("Ya agregadas");
    fireEvent.click(screen.getByRole("button", { name: "LISTO" }));
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("LISTO con datos sin guardar pide guardar o descartar, no los guarda en silencio", () => {
    renderStep();
    openForm();
    fill();
    fireEvent.click(screen.getByRole("button", { name: "LISTO" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Tienes una compra sin guardar");
    expect(savePayment).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "DESCARTAR" }));
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "LISTO" }));
    expect(next).toHaveBeenCalledTimes(1);
    expect(savePayment).not.toHaveBeenCalled();
  });
});
