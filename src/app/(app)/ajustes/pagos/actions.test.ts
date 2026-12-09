import { beforeEach, describe, expect, it, vi } from "vitest";

const rpcMock = vi.fn();
const revalidatePathMock = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (...a: unknown[]) => revalidatePathMock(...a) }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: async () => ({ rpc: rpcMock }),
}));

import {
  cancelPayment,
  deletePayment,
  payOccurrence,
  pausePayment,
  resumePayment,
  savePayment,
  skipOccurrence,
} from "./actions";

const ID = "33333333-3333-4333-8333-333333333333";
const ACCOUNT_ID = "11111111-1111-4111-8111-111111111111";
const CATEGORY_ID = "22222222-2222-4222-8222-222222222222";
const SAVE_ERROR = "No se pudo guardar. Intenta de nuevo.";

function tomorrow(): string {
  const d = new Date(Date.now() + 36 * 3600 * 1000);
  return d.toISOString().slice(0, 10);
}

const salary = {
  type: "salary",
  kind: "income",
  name: "Sueldo",
  amount: "12000",
  days: [15, 31],
  mode: "auto",
  accountId: ACCOUNT_ID,
  categoryId: CATEGORY_ID,
  startsOn: tomorrow(),
};
const msi = {
  type: "installment",
  kind: "expense",
  name: "Laptop",
  days: [5],
  mode: "manual",
  accountId: ACCOUNT_ID,
  categoryId: CATEGORY_ID,
  startsOn: tomorrow(),
  installments: { months: 12, alreadyPaid: 2, total: "12000" },
};

beforeEach(() => {
  rpcMock.mockReset();
  revalidatePathMock.mockReset();
});

describe("savePayment", () => {
  it("inválido: devuelve el primer mensaje de Zod sin llamar a la RPC", async () => {
    expect(await savePayment(null, { ...salary, name: "" })).toEqual({
      ok: false,
      error: "Escribe un nombre",
    });
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("alta de un pago normal: p_days arreglo y MSI nulos", async () => {
    rpcMock.mockResolvedValue({ data: ID, error: null });
    expect(await savePayment(null, salary)).toEqual({ ok: true });
    expect(rpcMock).toHaveBeenCalledWith("save_scheduled_payment", {
      p_id: null,
      p_name: "Sueldo",
      p_kind: "income",
      p_type: "salary",
      p_amount_cents: 1_200_000,
      p_days: [15, 31],
      p_account_id: ACCOUNT_ID,
      p_category_id: CATEGORY_ID,
      p_mode: "auto",
      p_starts_on: salary.startsOn,
      p_installments_total: null,
      p_installments_paid_before: null,
      p_total_cents: null,
    });
  });

  it("alta de MSI: manda meses, pagados y total", async () => {
    rpcMock.mockResolvedValue({ data: ID, error: null });
    expect(await savePayment(null, msi)).toEqual({ ok: true });
    expect(rpcMock).toHaveBeenCalledWith(
      "save_scheduled_payment",
      expect.objectContaining({
        p_type: "installment",
        p_days: [5],
        p_installments_total: 12,
        p_installments_paid_before: 2,
        p_total_cents: 1_200_000,
      }),
    );
  });

  it("edición: manda el id y no rechaza una fecha de inicio pasada", async () => {
    rpcMock.mockResolvedValue({ data: ID, error: null });
    expect(await savePayment(ID, { ...salary, startsOn: "2020-01-01" })).toEqual({ ok: true });
    expect(rpcMock).toHaveBeenCalledWith(
      "save_scheduled_payment",
      expect.objectContaining({ p_id: ID }),
    );
  });

  it("id de edición que no es uuid", async () => {
    expect(await savePayment("nope", salary)).toEqual({
      ok: false,
      error: "No encontramos ese pago",
    });
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("éxito revalida Inicio, pagos y movimientos", async () => {
    rpcMock.mockResolvedValue({ data: ID, error: null });
    await savePayment(null, salary);
    const paths = revalidatePathMock.mock.calls.map((c) => c[0]);
    expect(paths).toEqual(expect.arrayContaining(["/", "/ajustes/pagos", "/movimientos"]));
  });

  it("error de RPC no revalida", async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: "start_in_past" } });
    await savePayment(null, salary);
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });
});

describe("traducción de errores de la RPC", () => {
  const cases: [string, { message: string; code?: string }, string][] = [
    ["start_in_past", { message: "start_in_past" }, "La fecha de inicio no puede ser pasada"],
    ["occurrence_not_found", { message: "occurrence_not_found" }, "No encontramos ese pago"],
    ["payment_not_found", { message: "payment_not_found" }, "No encontramos ese pago"],
    [
      "occurrence_not_pending",
      { message: "occurrence_not_pending" },
      "Ese pago ya se marcó como no pagado este mes",
    ],
    [
      "payment_has_paid",
      { message: "payment_has_paid" },
      "Ya tiene cobros anotados: cancélalo en lugar de borrarlo",
    ],
    ["invalid_amount", { message: "invalid_amount" }, "El monto debe ser mayor a 0"],
    ["not_authenticated", { message: "not_authenticated" }, "Sesión expirada. Vuelve a entrar."],
    [
      "vales",
      { message: "Vales solo para: Despensa, Comida.", code: "23514" },
      "Vales solo para: Despensa, Comida.",
    ],
    ["otro", { message: "boom", code: "XX000" }, SAVE_ERROR],
    ["23514 sin mensaje de vales", { message: "otra regla", code: "23514" }, SAVE_ERROR],
  ];
  it.each(cases)("%s", async (_n, error, expected) => {
    rpcMock.mockResolvedValue({ data: null, error });
    expect(await skipOccurrence(ID)).toEqual({ ok: false, error: expected });
  });
});

describe("payOccurrence", () => {
  it("sin monto manda null y revalida", async () => {
    rpcMock.mockResolvedValue({ data: { status: "paid", transaction_id: ID }, error: null });
    expect(await payOccurrence(ID)).toEqual({ ok: true });
    expect(rpcMock).toHaveBeenCalledWith("pay_scheduled_occurrence", {
      p_occurrence_id: ID,
      p_amount_cents: null,
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/");
  });

  it("con monto distinto lo manda", async () => {
    rpcMock.mockResolvedValue({ data: { status: "paid" }, error: null });
    await payOccurrence(ID, 25_000);
    expect(rpcMock).toHaveBeenCalledWith("pay_scheduled_occurrence", {
      p_occurrence_id: ID,
      p_amount_cents: 25_000,
    });
  });

  it("already_paid no es error", async () => {
    rpcMock.mockResolvedValue({
      data: { status: "already_paid", transaction_id: ID },
      error: null,
    });
    expect(await payOccurrence(ID)).toEqual({ ok: true });
  });

  it("monto inválido no llama a la RPC", async () => {
    for (const bad of [0, -5, 1.5, 100_000_001]) {
      expect(await payOccurrence(ID, bad)).toEqual({
        ok: false,
        error: "El monto debe ser mayor a 0",
      });
    }
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("id no uuid", async () => {
    expect(await payOccurrence("x")).toEqual({ ok: false, error: "No encontramos ese pago" });
    expect(rpcMock).not.toHaveBeenCalled();
  });
});

describe("acciones simples", () => {
  const simple = [
    ["skipOccurrence", skipOccurrence, "skip_scheduled_occurrence", "p_occurrence_id"],
    ["pausePayment", pausePayment, "pause_scheduled_payment", "p_id"],
    ["resumePayment", resumePayment, "resume_scheduled_payment", "p_id"],
    ["cancelPayment", cancelPayment, "cancel_scheduled_payment", "p_id"],
    ["deletePayment", deletePayment, "delete_scheduled_payment", "p_id"],
  ] as const;

  it.each(simple)("%s llama a la RPC y revalida", async (_n, action, rpc, arg) => {
    rpcMock.mockResolvedValue({ data: null, error: null });
    expect(await action(ID)).toEqual({ ok: true });
    expect(rpcMock).toHaveBeenCalledWith(rpc, { [arg]: ID });
    expect(revalidatePathMock).toHaveBeenCalledWith("/ajustes/pagos");
  });

  it.each(simple)("%s con id no uuid", async (_n, action) => {
    expect(await action("x")).toEqual({ ok: false, error: "No encontramos ese pago" });
    expect(rpcMock).not.toHaveBeenCalled();
  });
});
