import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const next = vi.fn();
vi.mock("../useWelcome", () => ({
  useWelcome: () => ({
    step: 1,
    isLast: false,
    pending: false,
    error: null,
    next,
    skip: vi.fn(),
  }),
}));

const savePayment = vi.fn();
vi.mock("../../(app)/ajustes/pagos/actions", () => ({
  savePayment: (...a: unknown[]) => savePayment(...a),
}));
const ensureWelcomeAccount = vi.fn();
vi.mock("../actions", () => ({
  ensureWelcomeAccount: (...a: unknown[]) => ensureWelcomeAccount(...a),
}));

import { SalaryStep } from "./SalaryStep";

const CASH = "11111111-1111-4111-8111-111111111111";
const DEBIT = "22222222-2222-4222-8222-222222222222";
const INCOME = "33333333-3333-4333-8333-333333333333";
const accounts = [
  { id: CASH, name: "Efectivo" },
  { id: DEBIT, name: "Débito Banco Ejemplo" },
];

function setup(props: Partial<React.ComponentProps<typeof SalaryStep>> = {}) {
  return render(<SalaryStep accounts={accounts} incomeCategoryId={INCOME} {...props} />);
}
const amount = (v: string) =>
  fireEvent.change(screen.getByLabelText("¿Cuánto ganas al mes?"), { target: { value: v } });
const save = () => fireEvent.click(screen.getByRole("button", { name: "GUARDAR SUELDO" }));

beforeEach(() => {
  next.mockReset().mockResolvedValue(undefined);
  savePayment.mockReset().mockResolvedValue({ ok: true });
  ensureWelcomeAccount.mockReset().mockResolvedValue({ ok: true, accountId: DEBIT });
});

describe("SalaryStep", () => {
  it("muestra los campos, Automático por defecto y el aviso del primer pago", () => {
    setup();
    expect(screen.getByLabelText("¿Cuánto ganas al mes?")).toHaveAttribute("inputmode", "decimal");
    expect(screen.getByRole("radio", { name: "Cada quincena (15 y último)" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(screen.getByRole("radio", { name: "Automático" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(screen.getByLabelText("Cuenta donde cae")).toHaveValue(CASH);
    expect(screen.getByRole("option", { name: "+ Cuenta de débito nueva" })).toBeInTheDocument();
    expect(screen.getByText("El primer pago se anota en su próxima fecha")).toBeInTheDocument();
  });

  it("quincena divide el sueldo mensual entre 2, lo muestra y guarda días 15 y 31", async () => {
    setup();
    amount("17,400");
    expect(screen.getByText("Se anotan $8,700 cada quincena")).toBeInTheDocument();
    save();
    await waitFor(() => expect(next).toHaveBeenCalledTimes(1));
    expect(savePayment).toHaveBeenCalledWith(null, {
      type: "salary",
      kind: "income",
      name: "Sueldo",
      amount: "8700.00",
      days: [15, 31],
      mode: "auto",
      accountId: CASH,
      categoryId: INCOME,
    });
  });

  it("una vez al mes pide el día", async () => {
    setup();
    amount("20000");
    fireEvent.click(screen.getByRole("radio", { name: "Una vez al mes" }));
    expect(screen.getByText("Se anotan $20,000 cada mes")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Día del mes"), { target: { value: "30" } });
    fireEvent.click(screen.getByRole("radio", { name: "Manual" }));
    save();
    await waitFor(() => expect(savePayment).toHaveBeenCalled());
    expect(savePayment).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ days: [30], mode: "manual", amount: "20000.00" }),
    );
  });

  it("otros días pide dos días y divide entre 2", async () => {
    setup();
    amount("5000");
    fireEvent.click(screen.getByRole("radio", { name: "Otros días" }));
    fireEvent.change(screen.getByLabelText("Primer día"), { target: { value: "5" } });
    fireEvent.change(screen.getByLabelText("Segundo día"), { target: { value: "20" } });
    save();
    await waitFor(() => expect(savePayment).toHaveBeenCalled());
    expect(savePayment).toHaveBeenCalledWith(
      null,
      expect.objectContaining({ days: [5, 20], amount: "2500.00" }),
    );
  });

  it("con centavos impares redondea cada pago hacia abajo", async () => {
    setup();
    amount("15000.55");
    save();
    await waitFor(() => expect(savePayment).toHaveBeenCalled());
    expect(savePayment).toHaveBeenCalledWith(null, expect.objectContaining({ amount: "7500.27" }));
  });

  it("monto inválido: no muestra cálculo y lo manda tal cual para que la validación responda", async () => {
    savePayment.mockResolvedValue({ ok: false, error: "Monto inválido" });
    setup();
    amount("abc");
    expect(screen.queryByText(/Se anotan/)).not.toBeInTheDocument();
    save();
    expect(await screen.findByRole("alert")).toHaveTextContent("Monto inválido");
    expect(savePayment).toHaveBeenCalledWith(null, expect.objectContaining({ amount: "abc" }));
  });

  it("día vacío o fuera de rango no llama la acción", async () => {
    setup();
    amount("5000");
    fireEvent.click(screen.getByRole("radio", { name: "Una vez al mes" }));
    save();
    expect(await screen.findByRole("alert")).toHaveTextContent("Escribe un día del 1 al 31");
    expect(savePayment).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });

  it("cuenta nueva: primero ensureWelcomeAccount y luego savePayment con su id", async () => {
    setup();
    amount("17400");
    fireEvent.change(screen.getByLabelText("Cuenta donde cae"), {
      target: { value: "__new_debit__" },
    });
    fireEvent.change(screen.getByLabelText("Nombre de la cuenta"), {
      target: { value: "Nu" },
    });
    save();
    await waitFor(() => expect(next).toHaveBeenCalled());
    expect(ensureWelcomeAccount).toHaveBeenCalledWith({ name: "Nu", type: "debit" });
    expect(savePayment).toHaveBeenCalledWith(null, expect.objectContaining({ accountId: DEBIT }));
    expect(ensureWelcomeAccount.mock.invocationCallOrder[0]).toBeLessThan(
      savePayment.mock.invocationCallOrder[0]!,
    );
  });

  it("si ensureWelcomeAccount falla no guarda el pago y muestra el error", async () => {
    ensureWelcomeAccount.mockResolvedValue({ ok: false, error: "Escribe un nombre" });
    setup();
    amount("17400");
    fireEvent.change(screen.getByLabelText("Cuenta donde cae"), {
      target: { value: "__new_debit__" },
    });
    save();
    expect(await screen.findByRole("alert")).toHaveTextContent("Escribe un nombre");
    expect(savePayment).not.toHaveBeenCalled();
    expect(next).not.toHaveBeenCalled();
  });

  it("si savePayment falla muestra el error y no avanza", async () => {
    savePayment.mockResolvedValue({ ok: false, error: "El monto debe ser mayor a 0" });
    setup();
    save();
    expect(await screen.findByRole("alert")).toHaveTextContent("El monto debe ser mayor a 0");
    expect(next).not.toHaveBeenCalled();
  });

  it("si avanzar falla tras guardar, no vuelve a crear el sueldo: solo reintenta avanzar", async () => {
    next.mockRejectedValueOnce(new Error("red"));
    setup();
    amount("17400");
    save();
    const retry = await screen.findByRole("button", { name: "CONTINUAR" });
    expect(savePayment).toHaveBeenCalledTimes(1);
    fireEvent.click(retry);
    await waitFor(() => expect(next).toHaveBeenCalledTimes(2));
    expect(savePayment).toHaveBeenCalledTimes(1);
  });

  it("sueldo ya registrado (recargó a mitad): no muestra el formulario, solo CONTINUAR", () => {
    setup({ alreadySaved: true });
    expect(screen.queryByRole("button", { name: "GUARDAR SUELDO" })).toBeNull();
    expect(screen.getByText(/ya quedó registrado/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "CONTINUAR" }));
    expect(next).toHaveBeenCalledTimes(1);
  });

  it("sin rubro de ingreso deshabilita guardar y lo explica", () => {
    setup({ incomeCategoryId: null });
    expect(screen.getByRole("button", { name: "GUARDAR SUELDO" })).toBeDisabled();
    expect(screen.getByText("Primero crea un rubro de ingreso en Ajustes")).toBeInTheDocument();
  });

  it("sin cuentas ofrece solo la cuenta nueva", () => {
    setup({ accounts: [] });
    expect(screen.getByLabelText("Cuenta donde cae")).toHaveValue("__new_debit__");
    expect(screen.getByLabelText("Nombre de la cuenta")).toBeInTheDocument();
  });

  it("no pinta su propio SALTAR (lo pone el marco)", () => {
    setup();
    expect(screen.queryByRole("button", { name: "SALTAR" })).not.toBeInTheDocument();
  });
});
