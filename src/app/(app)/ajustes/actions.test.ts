import { beforeEach, describe, expect, it, vi } from "vitest";

const rpcMock = vi.fn();
const maybeSingleMock = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: async () => ({
    rpc: rpcMock,
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: maybeSingleMock }) }) }),
  }),
}));

import { createAccount, updateAccount } from "./actions";

const ACCOUNT_ID = "11111111-1111-4111-8111-111111111111";
const CATEGORY_ID = "22222222-2222-4222-8222-222222222222";
const vales = {
  name: "Vales",
  type: "voucher",
  categoryIds: [CATEGORY_ID],
  monthlyAmount: "",
  keepMonthly: true,
  renewalDay: "17",
};

beforeEach(() => {
  rpcMock.mockReset();
  maybeSingleMock.mockReset();
});

describe("cuentas Vales: monto mensual", () => {
  it("al editar en modo privado con monto guardado en 0 pide el monto y no llama a la RPC", async () => {
    maybeSingleMock.mockResolvedValue({
      data: { initial_balance_cents: 0, monthly_amount_cents: 0 },
      error: null,
    });
    expect(await updateAccount(ACCOUNT_ID, vales)).toEqual({
      ok: false,
      error: "Escribe el monto mensual de los vales",
    });
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("al editar con monto guardado válido llama a la RPC con ese monto", async () => {
    maybeSingleMock.mockResolvedValue({
      data: { initial_balance_cents: 0, monthly_amount_cents: 113_000 },
      error: null,
    });
    rpcMock.mockResolvedValue({ data: true, error: null });
    expect(await updateAccount(ACCOUNT_ID, vales)).toEqual({ ok: true });
    expect(rpcMock).toHaveBeenCalledWith(
      "save_account",
      expect.objectContaining({ p_monthly_amount_cents: 113_000 }),
    );
  });

  it("al crear sin monto positivo no llama a la RPC", async () => {
    expect(await createAccount({ ...vales, keepMonthly: true })).toEqual({
      ok: false,
      error: "Escribe el monto mensual de los vales",
    });
    expect(rpcMock).not.toHaveBeenCalled();
  });
});
