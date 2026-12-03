import { beforeEach, describe, expect, it, vi } from "vitest";

const insertMock = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: async () => ({ from: () => ({ insert: insertMock }) }),
}));

import { createTransaction } from "./actions";

function form(): FormData {
  const f = new FormData();
  f.set("kind", "expense");
  f.set("amount", "50");
  f.set("occurredAt", "2026-12-01T10:00");
  f.set("accountId", "11111111-1111-4111-8111-111111111111");
  f.set("categoryId", "22222222-2222-4222-8222-222222222222");
  f.set("note", "");
  return f;
}

beforeEach(() => insertMock.mockReset());

describe("createTransaction errores de la BD", () => {
  it("muestra tal cual el 23514 del trigger de Vales", async () => {
    insertMock.mockResolvedValue({
      error: { code: "23514", message: "Vales solo para: Comida, Súper." },
    });
    expect(await createTransaction(null, form())).toEqual({
      ok: false,
      error: "Vales solo para: Comida, Súper.",
    });
  });

  it("otros 23514 siguen con el error de tipo de rubro", async () => {
    insertMock.mockResolvedValue({ error: { code: "23514", message: "otra cosa" } });
    expect(await createTransaction(null, form())).toEqual({
      ok: false,
      error: "El rubro no corresponde al tipo de movimiento",
    });
  });
});
