import { describe, expect, it } from "vitest";
import { parsePublicEnv } from "./env";

const valid = {
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_FAKE",
  NEXT_PUBLIC_APP_ENV: "local",
};

describe("parsePublicEnv", () => {
  it("lanza un error legible que menciona NEXT_PUBLIC_SUPABASE_URL si falta", () => {
    expect(() => parsePublicEnv({})).toThrow(/NEXT_PUBLIC_SUPABASE_URL/);
  });

  it("devuelve el objeto con valores válidos", () => {
    expect(parsePublicEnv(valid)).toEqual(valid);
  });

  it("rechaza un NEXT_PUBLIC_APP_ENV desconocido", () => {
    expect(() => parsePublicEnv({ ...valid, NEXT_PUBLIC_APP_ENV: "staging" })).toThrow(
      /NEXT_PUBLIC_APP_ENV/,
    );
  });
});
