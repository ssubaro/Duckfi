import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../actions", () => ({ setBudget: vi.fn() }));

const { setBudget } = await import("../actions");
const { BudgetsEditor } = await import("./BudgetsEditor");

const rows = [
  {
    categoryId: "c1",
    name: "Comida",
    colorIndex: 0,
    values: { quincena: "1500", mes: "" },
    placeholders: { quincena: "Sin límite", mes: "Se calcula: $3,000" },
    voucher: false,
  },
  {
    categoryId: "c2",
    name: "Transporte",
    colorIndex: 1,
    values: { quincena: "", mes: "" },
    placeholders: { quincena: "Sin límite", mes: "Sin límite" },
    voucher: true,
  },
];

const row = (name: string) => screen.getByRole("listitem", { name });

async function flush() {
  await act(async () => {});
}

beforeEach(() => {
  vi.mocked(setBudget).mockReset();
  vi.mocked(setBudget).mockResolvedValue({ ok: true });
});

describe("BudgetsEditor", () => {
  it("presupuestos.cfg con una fila por rubro: swatch, Quincena y Mes de 44 px decimales", () => {
    render(<BudgetsEditor rows={rows} />);
    expect(screen.getByRole("region", { name: "presupuestos.cfg" })).toBeInTheDocument();
    const comida = within(row("Comida"));
    const q = comida.getByLabelText("Quincena de Comida");
    const m = comida.getByLabelText("Mes de Comida");
    expect(q).toHaveValue("1500");
    expect(m).toHaveValue("");
    expect(m).toHaveAttribute("placeholder", "Se calcula: $3,000");
    for (const input of [q, m]) {
      expect(input).toHaveAttribute("inputmode", "decimal");
      expect(input.className).toContain("h-11");
    }
    expect(comida.getByRole("button", { name: "GUARDAR Comida" })).toBeInTheDocument();
  });

  it("solo el rubro de vales lleva la etiqueta VALES", () => {
    render(<BudgetsEditor rows={rows} />);
    expect(within(row("Transporte")).getByText("VALES")).toBeInTheDocument();
    expect(within(row("Comida")).queryByText("VALES")).not.toBeInTheDocument();
  });

  it("al salir de un campo cambiado lo guarda; sin cambios no llama a la acción", async () => {
    render(<BudgetsEditor rows={rows} />);
    const q = screen.getByLabelText("Quincena de Comida");
    fireEvent.blur(q);
    await flush();
    expect(setBudget).not.toHaveBeenCalled();

    fireEvent.change(q, { target: { value: "2,000" } });
    fireEvent.blur(q);
    await flush();
    expect(setBudget).toHaveBeenCalledWith({
      categoryId: "c1",
      periodType: "quincena",
      amount: "2,000",
    });
    // Ya guardado: GUARDAR no lo vuelve a mandar.
    fireEvent.click(screen.getByRole("button", { name: "GUARDAR Comida" }));
    await flush();
    expect(setBudget).toHaveBeenCalledTimes(1);
  });

  it("GUARDAR manda los campos cambiados de la fila; vacío quita el límite", async () => {
    render(<BudgetsEditor rows={rows} />);
    fireEvent.change(screen.getByLabelText("Quincena de Comida"), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Mes de Comida"), { target: { value: "5000" } });
    fireEvent.click(screen.getByRole("button", { name: "GUARDAR Comida" }));
    await flush();
    expect(setBudget).toHaveBeenCalledWith({
      categoryId: "c1",
      periodType: "quincena",
      amount: "",
    });
    expect(setBudget).toHaveBeenCalledWith({ categoryId: "c1", periodType: "mes", amount: "5000" });
  });

  it("el error queda en la fila (aria-live) y se puede reintentar", async () => {
    vi.mocked(setBudget).mockResolvedValueOnce({
      ok: false,
      error: "Escribe un monto mayor a $0 y hasta $1,000,000.",
    });
    render(<BudgetsEditor rows={rows} />);
    const q = screen.getByLabelText("Quincena de Transporte");
    fireEvent.change(q, { target: { value: "0" } });
    fireEvent.blur(q);
    await flush();
    const status = within(row("Transporte")).getByText(
      "Escribe un monto mayor a $0 y hasta $1,000,000.",
    );
    expect(status.closest("[aria-live]")).not.toBeNull();
    expect(within(row("Comida")).queryByText(/Escribe un monto/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "GUARDAR Transporte" }));
    await flush();
    expect(setBudget).toHaveBeenCalledTimes(2);
    expect(within(row("Transporte")).queryByText(/Escribe un monto/)).not.toBeInTheDocument();
  });

  it("sin rubros de gasto lo dice", () => {
    render(<BudgetsEditor rows={[]} />);
    expect(screen.getByText("Aún no tienes rubros de gasto.")).toBeInTheDocument();
  });
});
