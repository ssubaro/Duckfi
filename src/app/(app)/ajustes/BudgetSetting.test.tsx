import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const updateMock = vi.fn();
vi.mock("./actions", () => ({ updatePeriodBudget: (i: unknown) => updateMock(i) }));

import { BudgetSetting } from "./BudgetSetting";

beforeEach(() => updateMock.mockReset().mockResolvedValue({ ok: true }));

describe("BudgetSetting", () => {
  it("formatea el monto guardado para editar", () => {
    const first = render(<BudgetSetting budgetCents={600000} />);
    expect(screen.getByLabelText("Presupuesto por quincena")).toHaveValue("6000");
    first.unmount();
    render(<BudgetSetting budgetCents={750050} />);
    expect(screen.getByLabelText("Presupuesto por quincena")).toHaveValue("7500.50");
  });

  it("muestra la nota y Quitar solo si hay presupuesto", () => {
    const first = render(<BudgetSetting budgetCents={null} />);
    expect(
      screen.getByText(
        "El mes usa el doble. Se usa solo si no tienes presupuestos por rubro (Metas › Presupuestos).",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Quitar" })).toBeNull();
    first.unmount();
    render(<BudgetSetting budgetCents={100} />);
    expect(screen.getByRole("button", { name: "Quitar" })).toBeInTheDocument();
  });

  it("GUARDAR envía el texto del campo", async () => {
    render(<BudgetSetting budgetCents={null} />);
    fireEvent.change(screen.getByLabelText("Presupuesto por quincena"), {
      target: { value: "7,500" },
    });
    fireEvent.click(screen.getByRole("button", { name: "GUARDAR" }));
    await waitFor(() => expect(updateMock).toHaveBeenCalledWith({ amount: "7,500" }));
  });

  it("Quitar envía vacío y limpia el campo", async () => {
    render(<BudgetSetting budgetCents={600000} />);
    fireEvent.click(screen.getByRole("button", { name: "Quitar" }));
    await waitFor(() => expect(updateMock).toHaveBeenCalledWith({ amount: "" }));
    expect(screen.getByLabelText("Presupuesto por quincena")).toHaveValue("");
  });

  it("muestra el error del servidor", async () => {
    updateMock.mockResolvedValue({
      ok: false,
      error: "Escribe un monto mayor a $0 y hasta $1,000,000.",
    });
    render(<BudgetSetting budgetCents={null} />);
    fireEvent.change(screen.getByLabelText("Presupuesto por quincena"), {
      target: { value: "0" },
    });
    fireEvent.click(screen.getByRole("button", { name: "GUARDAR" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Escribe un monto mayor a $0 y hasta $1,000,000.",
    );
  });

  it("si Quitar falla, conserva el valor del campo y el botón", async () => {
    updateMock.mockResolvedValue({ ok: false, error: "No se pudo guardar. Intenta de nuevo." });
    render(<BudgetSetting budgetCents={600000} />);
    fireEvent.click(screen.getByRole("button", { name: "Quitar" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByLabelText("Presupuesto por quincena")).toHaveValue("6000");
    expect(screen.getByRole("button", { name: "Quitar" })).toBeInTheDocument();
  });
});
