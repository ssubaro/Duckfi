import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
const signInWithPassword = vi.fn();

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: async () => ({ rpc, auth: { signInWithPassword } }),
}));

import { signIn } from "./actions";

const UNAVAILABLE = "No se pudo iniciar sesión. Intenta de nuevo en un momento.";
const prev = { error: null, lockedUntil: null };

function form(email = "demo@duckfi.test", password = "x") {
  const f = new FormData();
  f.set("email", email);
  f.set("password", password);
  return f;
}

const ok = (data: unknown) => ({ data, error: null });
const fail = { data: null, error: { message: "boom" } };

beforeEach(() => {
  rpc.mockReset();
  signInWithPassword.mockReset();
});

describe("signIn falla cerrado", () => {
  it("si la comprobación de bloqueo falla, no llama a Auth", async () => {
    rpc.mockResolvedValueOnce(fail);
    const state = await signIn(prev, form());
    expect(state.error).toBe(UNAVAILABLE);
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it("si registrar el fallo falla, devuelve el mensaje genérico", async () => {
    rpc.mockResolvedValueOnce(ok(null)).mockResolvedValueOnce(fail);
    signInWithPassword.mockResolvedValue({ error: { message: "bad" } });
    const state = await signIn(prev, form());
    expect(state.error).toBe(UNAVAILABLE);
    expect(state.error).not.toMatch(/quedan/);
  });

  it("si el conteo falla no inventa intentos restantes", async () => {
    rpc
      .mockResolvedValueOnce(ok(null))
      .mockResolvedValueOnce(ok(null))
      .mockResolvedValueOnce(ok(null))
      .mockResolvedValueOnce(fail);
    signInWithPassword.mockResolvedValue({ error: { message: "bad" } });
    const state = await signIn(prev, form());
    expect(state.error).toBe(UNAVAILABLE);
  });

  it("camino normal: fallo con 1 registro dice quedan 2 intentos", async () => {
    rpc
      .mockResolvedValueOnce(ok(null))
      .mockResolvedValueOnce(ok(null))
      .mockResolvedValueOnce(ok(null))
      .mockResolvedValueOnce(ok(1));
    signInWithPassword.mockResolvedValue({ error: { message: "bad" } });
    const state = await signIn(prev, form());
    expect(state.error).toBe("Correo o contraseña incorrectos · quedan 2 intentos");
  });
});
