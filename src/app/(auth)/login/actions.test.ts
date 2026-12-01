import { beforeEach, describe, expect, it, vi } from "vitest";

const rpc = vi.fn();
const signInWithPassword = vi.fn();
const authSignOut = vi.fn();

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: async () => ({
    rpc,
    auth: { signInWithPassword, signOut: authSignOut },
  }),
}));

import { signIn, signOut } from "./actions";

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
const badCredentials = { message: "Invalid login credentials", code: "invalid_credentials" };

beforeEach(() => {
  rpc.mockReset();
  signInWithPassword.mockReset();
  authSignOut.mockReset();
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
    signInWithPassword.mockResolvedValue({ error: badCredentials });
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
    signInWithPassword.mockResolvedValue({ error: badCredentials });
    const state = await signIn(prev, form());
    expect(state.error).toBe(UNAVAILABLE);
  });

  it("camino normal: fallo con 1 registro dice quedan 2 intentos", async () => {
    rpc
      .mockResolvedValueOnce(ok(null))
      .mockResolvedValueOnce(ok(null))
      .mockResolvedValueOnce(ok(null))
      .mockResolvedValueOnce(ok(1));
    signInWithPassword.mockResolvedValue({ error: badCredentials });
    const state = await signIn(prev, form());
    expect(state.error).toBe("Correo o contraseña incorrectos · quedan 2 intentos");
  });
});

describe("signIn: solo las credenciales inválidas cuentan como intento", () => {
  it.each([
    [
      "rate limit de Auth",
      { message: "Request rate limit reached", code: "over_request_rate_limit" },
    ],
    ["error sin código", { message: "fetch failed" }],
    ["correo sin confirmar", { message: "Email not confirmed", code: "email_not_confirmed" }],
  ])("%s → mensaje genérico sin registrar fallo", async (_label, authError) => {
    rpc.mockResolvedValueOnce(ok(null));
    signInWithPassword.mockResolvedValue({ error: authError });
    const state = await signIn(prev, form());
    expect(state.error).toBe(UNAVAILABLE);
    expect(state.lockedUntil).toBeNull();
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(rpc).not.toHaveBeenCalledWith("record_login_failure", expect.anything());
  });

  it("invalid_credentials sí registra el fallo", async () => {
    rpc
      .mockResolvedValueOnce(ok(null))
      .mockResolvedValueOnce(ok(null))
      .mockResolvedValueOnce(ok(null))
      .mockResolvedValueOnce(ok(1));
    signInWithPassword.mockResolvedValue({ error: badCredentials });
    await signIn(prev, form());
    expect(rpc).toHaveBeenCalledWith("record_login_failure", { p_email: "demo@duckfi.test" });
  });
});

describe("signOut", () => {
  it("cierra solo la sesión de este dispositivo (scope local)", async () => {
    authSignOut.mockResolvedValue({ error: null });
    await expect(signOut()).rejects.toThrow("REDIRECT:/login");
    expect(authSignOut).toHaveBeenCalledWith({ scope: "local" });
  });
});
