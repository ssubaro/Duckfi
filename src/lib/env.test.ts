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

  describe("NEXT_PUBLIC_SHORTCUT_URL (enlace de iCloud del Atajo)", () => {
    it("es opcional: sin valor o vacía queda undefined", () => {
      expect(parsePublicEnv(valid).NEXT_PUBLIC_SHORTCUT_URL).toBeUndefined();
      expect(
        parsePublicEnv({ ...valid, NEXT_PUBLIC_SHORTCUT_URL: "" }).NEXT_PUBLIC_SHORTCUT_URL,
      ).toBeUndefined();
    });

    it("acepta un enlace de iCloud de Atajos", () => {
      const url = "https://www.icloud.com/shortcuts/0123456789abcdef0123456789abcdef";
      const env = parsePublicEnv({ ...valid, NEXT_PUBLIC_SHORTCUT_URL: url });
      expect(env.NEXT_PUBLIC_SHORTCUT_URL).toBe(url);
    });

    it("rechaza cualquier otro enlace", () => {
      for (const bad of [
        "https://example.com/shortcuts/abc",
        "http://www.icloud.com/shortcuts/abc",
        "https://www.icloud.com/shortcuts/",
        "https://www.icloud.com.evil.com/shortcuts/abc",
        "no-es-url",
      ]) {
        expect(() => parsePublicEnv({ ...valid, NEXT_PUBLIC_SHORTCUT_URL: bad })).toThrow(
          /NEXT_PUBLIC_SHORTCUT_URL/,
        );
      }
    });
  });
});
