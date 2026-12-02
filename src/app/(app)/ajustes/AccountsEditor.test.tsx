import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const updateMock = vi.fn();
vi.mock("./actions", () => ({
  createAccount: vi.fn(),
  setAccountArchived: vi.fn(),
  setDefaultAccount: vi.fn(),
  updateAccount: (id: string, input: unknown) => updateMock(id, input),
}));

import { AccountsEditor, type AccountRow } from "./AccountsEditor";

function row(initial_balance_cents: number | null): AccountRow {
  return {
    id: "a1",
    name: "BBVA",
    type: "debit",
    archived: false,
    initial_balance_cents,
    balanceLabel: initial_balance_cents === null ? "$■■■■" : "$1,000",
  } as AccountRow;
}

beforeEach(() => updateMock.mockReset().mockResolvedValue({ ok: true }));

describe("AccountsEditor edición con saldo oculto", () => {
  it("si la privacidad se apaga con el formulario abierto, guardar sigue mandando keepBalance", async () => {
    const { rerender } = render(<AccountsEditor accounts={[row(null)]} defaultAccountId={null} />);
    fireEvent.click(screen.getByRole("button", { name: "Editar BBVA" }));
    expect(screen.getByLabelText("Saldo inicial")).toHaveValue("");
    // Refresh RSC con el saldo ya visible mientras el formulario sigue abierto.
    rerender(<AccountsEditor accounts={[row(100_000)]} defaultAccountId={null} />);
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
    await waitFor(() => expect(updateMock).toHaveBeenCalled());
    expect(updateMock).toHaveBeenCalledWith(
      "a1",
      expect.objectContaining({ initialBalance: "", keepBalance: true }),
    );
  });
});
