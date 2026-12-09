import { beforeEach, describe, expect, it, vi } from "vitest";

const signUp = vi.fn();
const cookieDelete = vi.fn();

vi.mock("next/headers", () => ({
  cookies: async () => ({ delete: cookieDelete }),
}));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));
vi.mock("@/lib/supabase/server", () => ({
  createServerSupabase: async () => ({ auth: { signUp } }),
}));

import { signUp as signUpAction } from "./actions";
import { randomUUID } from "node:crypto";

const TEST_PASSWORD = `pw-${randomUUID()}`;

const prev = { error: null };

function form(overrides: Record<string, string | null> = {}) {
  const values: Record<string, string | null> = {
    displayName: "Ana",
    email: "ana@x.mx",
    password: TEST_PASSWORD,
    inviteCode: "DUCKFI-LOCAL",
    privacy: "on",
    ...overrides,
  };
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) if (v !== null) f.set(k, v);
  return f;
}

const keptValues = { displayName: "Ana", email: "ana@x.mx", inviteCode: "DUCKFI-LOCAL" };

beforeEach(() => {
  signUp.mockReset();
  cookieDelete.mockReset();
});

describe("signUp", () => {
  it("datos inválidos: primer mensaje de validación, sin llamar a Auth", async () => {
    const state = await signUpAction(prev, form({ password: "corta" }));
    expect(state.error).toBe("Mínimo 8 caracteres");
    expect(state.values).toEqual(keptValues);
    expect(signUp).not.toHaveBeenCalled();
  });

  it("manda nombre y código en los metadatos y redirige a la bienvenida", async () => {
    signUp.mockResolvedValue({ data: {}, error: null });
    await expect(signUpAction(prev, form())).rejects.toThrow("REDIRECT:/bienvenida");
    expect(signUp).toHaveBeenCalledWith({
      email: "ana@x.mx",
      password: TEST_PASSWORD,
      options: { data: { display_name: "Ana", invite_code: "DUCKFI-LOCAL" } },
    });
    expect(cookieDelete).toHaveBeenCalled();
  });

  it.each([
    [
      { message: "El código de invitación no es válido", code: "unexpected_failure" },
      "El código de invitación no es válido",
    ],
    [
      { message: "User already registered", code: "user_already_exists" },
      "Ese correo ya tiene cuenta. Entra con tu contraseña.",
    ],
    [{ message: "weak", code: "weak_password" }, "Elige una contraseña más segura."],
    [
      { message: "boom", code: "over_request_rate_limit" },
      "No se pudo crear la cuenta. Intenta de nuevo en un momento.",
    ],
  ])("error de Auth %o → «%s», sin la contraseña", async (error, message) => {
    signUp.mockResolvedValue({ data: {}, error });
    const state = await signUpAction(prev, form());
    expect(state.error).toBe(message);
    expect(state.values).toEqual(keptValues);
    expect(JSON.stringify(state)).not.toContain(TEST_PASSWORD);
  });
});
