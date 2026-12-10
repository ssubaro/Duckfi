import { beforeEach, describe, expect, it, vi } from "vitest";

const rpcMock = vi.fn();
const getUserMock = vi.fn();
const revalidatePathMock = vi.fn();
const redirectMock = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: (...a: unknown[]) => revalidatePathMock(...a) }));
vi.mock("next/navigation", () => ({ redirect: (...a: unknown[]) => redirectMock(...a) }));

// Cadena de consulta: from(t).select().eq().eq() → accounts; from(t).update().eq().lt()/is() → profiles.
const accountsResult = vi.fn();
const updateResult = vi.fn();
const calls: { op: string; args: unknown[] }[] = [];

function chain(resolve: () => unknown) {
  const handler: ProxyHandler<object> = {
    get(_t, prop: string) {
      if (prop === "then") {
        return (ok: (v: unknown) => unknown, bad: (e: unknown) => unknown) =>
          Promise.resolve(resolve()).then(ok, bad);
      }
      return (...args: unknown[]) => {
        calls.push({ op: prop, args });
        return new Proxy({}, handler);
      };
    },
  };
  return new Proxy({}, handler);
}

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: async () => ({
    rpc: rpcMock,
    auth: { getUser: getUserMock },
    from: (table: string) => {
      calls.push({ op: "from", args: [table] });
      return {
        select: (...a: unknown[]) => {
          calls.push({ op: "select", args: a });
          return chain(() => accountsResult());
        },
        update: (...a: unknown[]) => {
          calls.push({ op: "update", args: a });
          return chain(() => updateResult());
        },
      };
    },
  }),
}));

import {
  advanceOnboarding,
  applyCategoryTemplate,
  ensureWelcomeAccount,
  finishOnboarding,
} from "./actions";

const SAVE_ERROR = "No se pudo guardar. Intenta de nuevo.";
const USER_ID = "99999999-9999-4999-8999-999999999999";
const ACCOUNT_ID = "11111111-1111-4111-8111-111111111111";
const NEW_ID = "22222222-2222-4222-8222-222222222222";

beforeEach(() => {
  rpcMock.mockReset();
  getUserMock.mockReset().mockResolvedValue({ data: { user: { id: USER_ID } }, error: null });
  revalidatePathMock.mockReset();
  redirectMock.mockReset();
  accountsResult.mockReset();
  updateResult.mockReset().mockReturnValue({ error: null });
  calls.length = 0;
});

describe("applyCategoryTemplate", () => {
  const valid = { expenses: ["Comida", "Otros"], incomes: ["Sueldo"] };

  it("inválida: primer mensaje de Zod sin llamar a la RPC", async () => {
    expect(await applyCategoryTemplate({ expenses: ["Comida"], incomes: ["Sueldo"] })).toEqual({
      ok: false,
      error: "Deja el rubro Otros",
    });
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("válida: llama la RPC, revalida y devuelve ok", async () => {
    rpcMock.mockResolvedValue({ data: null, error: null });
    expect(await applyCategoryTemplate(valid)).toEqual({ ok: true });
    expect(rpcMock).toHaveBeenCalledWith("apply_category_template", {
      p_expenses: ["Comida", "Otros"],
      p_incomes: ["Sueldo"],
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/", "layout");
  });

  it("invalid_template → mensaje de nombres", async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: "invalid_template" } });
    expect(await applyCategoryTemplate(valid)).toEqual({
      ok: false,
      error: "Revisa los nombres de tus categorías",
    });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("otro error → mensaje genérico", async () => {
    rpcMock.mockResolvedValue({ data: null, error: { message: "boom" } });
    expect(await applyCategoryTemplate(valid)).toEqual({ ok: false, error: SAVE_ERROR });
  });
});

describe("ensureWelcomeAccount", () => {
  it("entrada inválida: error de Zod sin consultar", async () => {
    expect(await ensureWelcomeAccount({ name: "", type: "debit" })).toEqual({
      ok: false,
      error: "Escribe un nombre",
    });
    expect(rpcMock).not.toHaveBeenCalled();
    expect(calls).toHaveLength(0);
  });

  it("reutiliza la cuenta del mismo nombre (sin mayúsculas) y tipo", async () => {
    accountsResult.mockReturnValue({
      data: [
        { id: "otra", name: "Nómina" },
        { id: ACCOUNT_ID, name: "débito banco ejemplo" },
      ],
      error: null,
    });
    expect(await ensureWelcomeAccount({ name: "Débito Banco Ejemplo", type: "debit" })).toEqual({
      ok: true,
      accountId: ACCOUNT_ID,
    });
    expect(rpcMock).not.toHaveBeenCalled();
    expect(calls).toContainEqual({ op: "eq", args: ["archived", false] });
    expect(calls).toContainEqual({ op: "eq", args: ["type", "debit"] });
  });

  it("si no existe, la crea con save_account", async () => {
    accountsResult.mockReturnValue({ data: [{ id: "x", name: "Otra" }], error: null });
    rpcMock.mockResolvedValue({ data: NEW_ID, error: null });
    expect(await ensureWelcomeAccount({ name: "Tarjeta de crédito", type: "credit" })).toEqual({
      ok: true,
      accountId: NEW_ID,
    });
    expect(rpcMock).toHaveBeenCalledWith("save_account", {
      p_id: null,
      p_name: "Tarjeta de crédito",
      p_type: "credit",
      p_initial_balance_cents: 0,
      p_category_ids: [],
      p_monthly_amount_cents: null,
      p_renewal_day: null,
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/", "layout");
  });

  it("error al consultar → mensaje genérico", async () => {
    accountsResult.mockReturnValue({ data: null, error: { message: "x" } });
    expect(await ensureWelcomeAccount({ name: "A", type: "debit" })).toEqual({
      ok: false,
      error: SAVE_ERROR,
    });
    expect(rpcMock).not.toHaveBeenCalled();
  });

  it("error de save_account o sin id → mensaje genérico", async () => {
    accountsResult.mockReturnValue({ data: [], error: null });
    rpcMock.mockResolvedValueOnce({ data: null, error: { message: "x" } });
    expect(await ensureWelcomeAccount({ name: "A", type: "debit" })).toEqual({
      ok: false,
      error: SAVE_ERROR,
    });
    rpcMock.mockResolvedValueOnce({ data: null, error: null });
    expect(await ensureWelcomeAccount({ name: "A", type: "debit" })).toEqual({
      ok: false,
      error: SAVE_ERROR,
    });
  });
});

describe("advanceOnboarding", () => {
  it("sube el paso solo si es mayor y aún no termina", async () => {
    expect(await advanceOnboarding(3)).toEqual({ ok: true });
    expect(calls).toContainEqual({ op: "update", args: [{ onboarding_step: 3 }] });
    expect(calls).toContainEqual({ op: "eq", args: ["user_id", USER_ID] });
    expect(calls).toContainEqual({ op: "lt", args: ["onboarding_step", 3] });
    expect(calls).toContainEqual({ op: "is", args: ["onboarded_at", null] });
  });

  it.each([-1, 8, 1.5, "2", NaN, null])("rechaza %s sin llamar a Supabase", async (bad) => {
    expect(await advanceOnboarding(bad as number)).toEqual({ ok: false, error: "Paso inválido" });
    expect(calls).toHaveLength(0);
    expect(getUserMock).not.toHaveBeenCalled();
  });

  it("sin sesión", async () => {
    getUserMock.mockResolvedValue({ data: { user: null }, error: null });
    expect(await advanceOnboarding(2)).toEqual({
      ok: false,
      error: "Sesión expirada. Vuelve a entrar.",
    });
  });

  it("error de la BD → mensaje genérico", async () => {
    updateResult.mockReturnValue({ error: { message: "x" } });
    expect(await advanceOnboarding(2)).toEqual({ ok: false, error: SAVE_ERROR });
  });
});

describe("finishOnboarding", () => {
  it("marca onboarded_at, deja el paso en 7 y redirige a Inicio", async () => {
    await finishOnboarding();
    const update = calls.find((c) => c.op === "update");
    const patch = update?.args[0] as { onboarded_at: string; onboarding_step: number };
    expect(patch.onboarding_step).toBe(7);
    expect(Number.isNaN(Date.parse(patch.onboarded_at))).toBe(false);
    expect(calls).toContainEqual({ op: "is", args: ["onboarded_at", null] });
    expect(revalidatePathMock).toHaveBeenCalledWith("/", "layout");
    expect(redirectMock).toHaveBeenCalledWith("/");
  });

  it("si falla el update no redirige", async () => {
    updateResult.mockReturnValue({ error: { message: "x" } });
    expect(await finishOnboarding()).toEqual({ ok: false, error: SAVE_ERROR });
    expect(redirectMock).not.toHaveBeenCalled();
  });

  it("sin sesión", async () => {
    getUserMock.mockResolvedValue({ data: { user: null }, error: null });
    expect(await finishOnboarding()).toEqual({
      ok: false,
      error: "Sesión expirada. Vuelve a entrar.",
    });
    expect(redirectMock).not.toHaveBeenCalled();
  });
});
