import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const next = vi.fn();
const skip = vi.fn();
vi.mock("../useWelcome", () => ({
  useWelcome: () => ({ step: 6, isLast: true, pending: false, error: null, next, skip }),
}));

const updatePeriodBudget = vi.fn();
vi.mock("../../(app)/ajustes/actions", () => ({
  updatePeriodBudget: (i: unknown) => updatePeriodBudget(i),
}));

import { BudgetStep } from "./BudgetStep";

const LABEL = "Presupuesto por quincena";
const finish = () => screen.getByRole("button", { name: "TERMINAR" });

beforeEach(() => {
  next.mockReset().mockResolvedValue(undefined);
  skip.mockReset().mockResolvedValue(undefined);
  updatePeriodBudget.mockReset().mockResolvedValue({ ok: true });
});

describe("BudgetStep", () => {
  it("precarga lo sugerido en pesos y explica los pagos fijos", () => {
    render(<BudgetStep suggestedCents={900000} fixedPerPeriodCents={300000} />);
    expect(screen.getByLabelText(LABEL)).toHaveValue("9000");
    expect(screen.getByText("De esto, $3,000 ya van a tus pagos fijos")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Es todo lo que puedes gastar cada quincena; tus pagos fijos se descuentan solos",
      ),
    ).toBeInTheDocument();
    expect(finish().className).toContain("min-h-11");
  });

  it("muestra centavos sin ceros sobrantes", () => {
    render(<BudgetStep suggestedCents={670050} fixedPerPeriodCents={0} />);
    expect(screen.getByLabelText(LABEL)).toHaveValue("6700.50");
  });

  it("TERMINAR guarda el monto y luego termina", async () => {
    render(<BudgetStep suggestedCents={900000} fixedPerPeriodCents={300000} />);
    fireEvent.click(finish());
    await waitFor(() => expect(next).toHaveBeenCalledTimes(1));
    expect(updatePeriodBudget).toHaveBeenCalledWith({ amount: "9000" });
    expect(updatePeriodBudget.mock.invocationCallOrder[0]).toBeLessThan(
      next.mock.invocationCallOrder[0]!,
    );
  });

  it("manda el monto editado", async () => {
    render(<BudgetStep suggestedCents={900000} fixedPerPeriodCents={0} />);
    fireEvent.change(screen.getByLabelText(LABEL), { target: { value: "8000" } });
    fireEvent.click(finish());
    await waitFor(() => expect(updatePeriodBudget).toHaveBeenCalledWith({ amount: "8000" }));
  });

  it("sin sugerencia el campo queda vacío, con aviso y placeholder", () => {
    render(<BudgetStep suggestedCents={null} fixedPerPeriodCents={0} />);
    const input = screen.getByLabelText(LABEL);
    expect(input).toHaveValue("");
    expect(input).toHaveAttribute("placeholder");
    expect(
      screen.getByText("Sin sueldo registrado no podemos sugerir un monto"),
    ).toBeInTheDocument();
  });

  it("campo vacío: termina sin guardar presupuesto", async () => {
    render(<BudgetStep suggestedCents={null} fixedPerPeriodCents={0} />);
    fireEvent.click(finish());
    await waitFor(() => expect(next).toHaveBeenCalledTimes(1));
    expect(updatePeriodBudget).not.toHaveBeenCalled();
  });

  it("monto inválido: error del servidor en role=alert y no termina", async () => {
    updatePeriodBudget.mockResolvedValue({
      ok: false,
      error: "Escribe un monto mayor a $0 y hasta $1,000,000.",
    });
    render(<BudgetStep suggestedCents={null} fixedPerPeriodCents={0} />);
    fireEvent.change(screen.getByLabelText(LABEL), { target: { value: "abc" } });
    fireEvent.click(finish());
    expect(await screen.findByRole("alert")).toHaveTextContent("Escribe un monto mayor a $0");
    expect(next).not.toHaveBeenCalled();
  });

  it("avisa si los pagos fijos superan el monto, sin bloquear", async () => {
    render(<BudgetStep suggestedCents={900000} fixedPerPeriodCents={300000} />);
    expect(screen.queryByRole("status")).toBeNull();
    fireEvent.change(screen.getByLabelText(LABEL), { target: { value: "2000" } });
    expect(screen.getByRole("status")).toHaveTextContent("Tus pagos fijos ya superan este monto");
    fireEvent.click(finish());
    await waitFor(() => expect(next).toHaveBeenCalledTimes(1));
  });

  it("un doble toque guarda una sola vez", async () => {
    render(<BudgetStep suggestedCents={900000} fixedPerPeriodCents={0} />);
    fireEvent.click(finish());
    fireEvent.click(finish());
    await waitFor(() => expect(next).toHaveBeenCalledTimes(1));
    expect(updatePeriodBudget).toHaveBeenCalledTimes(1);
  });
});
