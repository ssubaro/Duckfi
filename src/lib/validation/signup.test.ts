import { describe, expect, it } from "vitest";
import { signupSchema } from "./signup";

const valid = {
  displayName: "Ana",
  email: "ana@x.mx",
  password: "12345678",
  inviteCode: "ABC",
  privacy: "on",
};

function firstError(input: Record<string, unknown>): string | undefined {
  const r = signupSchema.safeParse(input);
  return r.success ? undefined : r.error.issues[0]?.message;
}

describe("signupSchema", () => {
  it("acepta datos válidos y recorta el nombre", () => {
    const r = signupSchema.safeParse({ ...valid, displayName: "  Ana  " });
    expect(r.success && r.data.displayName).toBe("Ana");
  });

  it.each([
    [{ displayName: "  " }, "Escribe tu nombre"],
    [{ displayName: "x".repeat(41) }, "Máximo 40 caracteres"],
    [{ email: "no-es-correo" }, "Escribe un correo válido"],
    [{ password: "1234567" }, "Mínimo 8 caracteres"],
    [{ inviteCode: "   " }, "Escribe tu código de invitación"],
    [{ privacy: null }, "Acepta el aviso de privacidad"],
  ])("rechaza %o con «%s»", (override, message) => {
    expect(firstError({ ...valid, ...override })).toBe(message);
  });
});
