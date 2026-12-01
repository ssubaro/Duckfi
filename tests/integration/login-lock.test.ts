import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { inject } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import { adminClient, uniqueEmail } from "./helpers";

let anon: SupabaseClient<Database>;

beforeAll(() => {
  const { apiUrl, publishableKey } = inject("supabase");
  anon = createClient<Database>(apiUrl, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
});

async function fail(email: string, times: number) {
  for (let i = 0; i < times; i++) {
    const { error } = await anon.rpc("record_login_failure", { p_email: email });
    expect(error).toBeNull();
  }
}

describe("bloqueo de login", () => {
  it("con 2 fallos no hay bloqueo", async () => {
    const email = uniqueEmail("lock2");
    await fail(email, 2);
    const { data, error } = await anon.rpc("login_locked_until", { p_email: email });
    expect(error).toBeNull();
    expect(data).toBeNull();
    const { data: count } = await anon.rpc("login_failures_count", { p_email: email });
    expect(count).toBe(2);
  });

  it("con 3 fallos bloquea ~15 minutos", async () => {
    const email = uniqueEmail("lock3");
    await fail(email, 3);
    const { data, error } = await anon.rpc("login_locked_until", { p_email: email });
    expect(error).toBeNull();
    const diffMin = (new Date(data as string).getTime() - Date.now()) / 60_000;
    expect(diffMin).toBeGreaterThan(14);
    expect(diffMin).toBeLessThanOrEqual(15.1);
  });

  it("normaliza mayúsculas y espacios del correo", async () => {
    const tag = uniqueEmail("Norm");
    await fail(` ${tag.toUpperCase()} `, 3);
    const { data } = await anon.rpc("login_locked_until", { p_email: tag.toLowerCase() });
    expect(data).not.toBeNull();
  });

  it("fallos viejos (> 15 min) no cuentan", async () => {
    const email = uniqueEmail("old");
    const rows = [0, 1, 2].map(() => ({
      email,
      success: false,
      attempted_at: new Date(Date.now() - 20 * 60_000).toISOString(),
    }));
    const { error } = await adminClient().from("login_attempts").insert(rows);
    expect(error).toBeNull();
    const { data } = await anon.rpc("login_locked_until", { p_email: email });
    expect(data).toBeNull();
  });

  it("anon no puede ejecutar clear_login_failures", async () => {
    const { error } = await anon.rpc("clear_login_failures");
    expect(error).not.toBeNull();
  });

  it("anon no puede leer login_attempts", async () => {
    const { data, error } = await anon.from("login_attempts").select("*");
    expect(error).not.toBeNull();
    expect(data).toBeNull();
  });
});

describe("record_login_failure: límites de la tabla", () => {
  async function rowsFor(email: string) {
    const { data, error } = await adminClient()
      .from("login_attempts")
      .select("id")
      .eq("email", email);
    expect(error).toBeNull();
    return data ?? [];
  }

  it("un correo de más de 320 caracteres no se guarda", async () => {
    const email = "a".repeat(321 - "@duckfi.test".length) + "@duckfi.test";
    expect(email).toHaveLength(321);
    const { error } = await anon.rpc("record_login_failure", { p_email: email });
    expect(error).toBeNull();
    expect(await rowsFor(email)).toEqual([]);
  });

  it("un correo de 320 caracteres sí se guarda", async () => {
    const tag = uniqueEmail("len");
    const email = "b".repeat(320 - tag.length) + tag;
    expect(email).toHaveLength(320);
    await fail(email, 1);
    expect(await rowsFor(email)).toHaveLength(1);
  });

  it("cada llamada borra los intentos de más de 1 día", async () => {
    const stale = uniqueEmail("stale");
    const recent = uniqueEmail("recent");
    const { error } = await adminClient()
      .from("login_attempts")
      .insert([
        {
          email: stale,
          success: false,
          attempted_at: new Date(Date.now() - 25 * 3600_000).toISOString(),
        },
        {
          email: recent,
          success: false,
          attempted_at: new Date(Date.now() - 23 * 3600_000).toISOString(),
        },
      ]);
    expect(error).toBeNull();

    await fail(uniqueEmail("trigger"), 1);

    expect(await rowsFor(stale)).toEqual([]);
    expect(await rowsFor(recent)).toHaveLength(1);
  });
});
