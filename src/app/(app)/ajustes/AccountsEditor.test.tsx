import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const updateMock = vi.fn();
const createMock = vi.fn();
vi.mock("./actions", () => ({
  createAccount: (input: unknown) => createMock(input),
  setAccountArchived: vi.fn(),
  setDefaultAccount: vi.fn(),
  updateAccount: (id: string, input: unknown) => updateMock(id, input),
}));

import type { Category } from "@/lib/data/catalog";
import { AccountsEditor, type AccountRow } from "./AccountsEditor";

const cat = (id: string, name: string, kind = "expense", archived = false): Category =>
  ({ id, name, kind, archived, color_index: 1 }) as unknown as Category;
const categories = [
  cat("c1", "Súper"),
  cat("c2", "Comida"),
  cat("c3", "Salidas"),
  cat("c4", "Viejo", "expense", true),
  cat("c5", "Sueldo", "income"),
];

function row(initial_balance_cents: number | null): AccountRow {
  return {
    id: "a1",
    name: "BBVA",
    type: "debit",
    archived: false,
    initial_balance_cents,
    balanceLabel: initial_balance_cents === null ? "$■■■■" : "$1,000",
    allowedCategoryIds: [],
  } as unknown as AccountRow;
}

beforeEach(() => {
  updateMock.mockReset().mockResolvedValue({ ok: true });
  createMock.mockReset().mockResolvedValue({ ok: true });
});

describe("AccountsEditor edición con saldo oculto", () => {
  it("si la privacidad se apaga con el formulario abierto, guardar sigue mandando keepBalance", async () => {
    const { rerender } = render(
      <AccountsEditor accounts={[row(null)]} categories={categories} defaultAccountId={null} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Editar BBVA" }));
    expect(screen.getByLabelText("Saldo inicial")).toHaveValue("");
    // Refresh RSC con el saldo ya visible mientras el formulario sigue abierto.
    rerender(
      <AccountsEditor accounts={[row(100_000)]} categories={categories} defaultAccountId={null} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(updateMock).toHaveBeenCalled());
    expect(updateMock).toHaveBeenCalledWith(
      "a1",
      expect.objectContaining({ initialBalance: "", keepBalance: true }),
    );
  });
});

describe("AccountsEditor Vales", () => {
  function openNew() {
    render(<AccountsEditor accounts={[]} categories={categories} defaultAccountId={null} />);
    fireEvent.click(screen.getByRole("button", { name: "+ CUENTA" }));
  }

  it("ofrece el tipo Vales y muestra solo rubros de gasto no archivados", () => {
    openNew();
    expect(screen.queryByRole("checkbox")).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: "Vales" }));
    const names = screen.getAllByRole("checkbox").map((c) => c.closest("label")?.textContent);
    expect(names).toEqual(["Súper", "Comida", "Salidas"]);
  });

  it("guardar sin marcar rubros muestra el error del esquema", async () => {
    createMock.mockResolvedValue({ ok: false, error: "Elige al menos un rubro para los vales" });
    openNew();
    fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Edenred" } });
    fireEvent.click(screen.getByRole("radio", { name: "Vales" }));
    fireEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));
    expect(await screen.findByText("Elige al menos un rubro para los vales")).toBeInTheDocument();
    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({ type: "voucher", categoryIds: [] }),
    );
  });

  it("manda los rubros marcados", async () => {
    openNew();
    fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Edenred" } });
    fireEvent.click(screen.getByRole("radio", { name: "Vales" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Comida" }));
    fireEvent.click(screen.getByRole("button", { name: "Crear cuenta" }));
    await waitFor(() => expect(createMock).toHaveBeenCalled());
    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({ type: "voucher", categoryIds: ["c2"] }),
    );
  });

  it("la fila de una cuenta Vales lista los rubros ordenados", () => {
    const vales = {
      ...row(100_000),
      id: "a2",
      name: "Edenred",
      type: "voucher",
      allowedCategoryIds: ["c1", "c3", "c2"],
    } as AccountRow;
    render(<AccountsEditor accounts={[vales]} categories={categories} defaultAccountId={null} />);
    expect(screen.getByText(/Vales · Comida, Salidas, Súper/)).toBeInTheDocument();
  });
});
