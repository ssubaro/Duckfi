import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import {
  adminClient,
  createTestUser,
  deleteTestUsers,
  LOCAL_INVITE_CODE,
  uniqueEmail,
} from "./helpers";
import { randomUUID } from "node:crypto";

const TEST_PASSWORD = `pw-${randomUUID()}`;

const INVALID = "El código de invitación no es válido";
const OFF_CODE = "DUCKFI-OFF";
const DEMO = "d0c0f1d0-0000-4000-8000-000000000001";
const PREFS = "d0c0f1d0-0000-4000-8000-000000000002";
const noSession = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
} as const;

function publicClient(): SupabaseClient<Database> {
  const { apiUrl, publishableKey } = inject("supabase");
  return createClient<Database>(apiUrl, publishableKey, noSession);
}

async function userIdByEmail(email: string): Promise<string | null> {
  const { data, error } = await adminClient().auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  return data.users.find((u) => u.email === email)?.id ?? null;
}

describe("registro con código de invitación", () => {
  const sql = postgres(inject("supabase").dbUrl, { max: 1 });
  const createdUserIds: string[] = [];

  beforeAll(async () => {
    await sql`
      insert into public.invite_codes (code_hash, active, note)
      values (encode(extensions.digest(${OFF_CODE}, 'sha256'), 'hex'), false, 'prueba: desactivado')
      on conflict (code_hash) do nothing`;
  });

  afterAll(async () => {
    await sql`
      delete from public.invite_codes
      where code_hash = encode(extensions.digest(${OFF_CODE}, 'sha256'), 'hex')`;
    await sql.end();
    await deleteTestUsers(createdUserIds);
  });

  it("crea la cuenta con código válido y los datos iniciales", async () => {
    const client = publicClient();
    const email = uniqueEmail("signup");
    const { data, error } = await client.auth.signUp({
      email,
      password: TEST_PASSWORD,
      options: { data: { display_name: "Ana", invite_code: LOCAL_INVITE_CODE } },
    });
    expect(error).toBeNull();
    expect(data.session).not.toBeNull();
    const userId = data.user!.id;
    createdUserIds.push(userId);

    const { data: accounts } = await client.from("accounts").select("id, name, type");
    expect(accounts?.map((a) => ({ name: a.name, type: a.type }))).toEqual([
      { name: "Efectivo", type: "cash" },
    ]);
    const { data: profile } = await client
      .from("profiles")
      .select("default_account_id, onboarded_at, display_name")
      .single();
    expect(profile?.default_account_id).toBe(accounts?.[0]?.id);
    expect(profile?.onboarded_at).toBeNull();
    expect(profile?.display_name).toBe("Ana");

    const { data: categories } = await client
      .from("categories")
      .select("name, kind, color_index")
      .order("color_index");
    expect(categories?.map((c) => [c.name, c.kind, c.color_index])).toEqual([
      ["Comida", "expense", 0],
      ["Otros", "expense", 1],
      ["Sueldo", "income", 2],
    ]);

    const { data: admin } = await adminClient().auth.admin.getUserById(userId);
    expect(admin.user?.user_metadata).not.toHaveProperty("invite_code");
    expect(admin.user?.user_metadata).toMatchObject({ display_name: "Ana" });
  });

  it("recorta a 60 caracteres un nombre largo en vez de fallar", async () => {
    const { data, error } = await publicClient().auth.signUp({
      email: uniqueEmail("signup-largo"),
      password: TEST_PASSWORD,
      options: { data: { invite_code: LOCAL_INVITE_CODE, display_name: `  ${"x".repeat(80)}  ` } },
    });
    expect(error).toBeNull();
    createdUserIds.push(data.user!.id);
    const { data: profile } = await adminClient()
      .from("profiles")
      .select("display_name")
      .eq("user_id", data.user!.id)
      .single();
    expect(profile?.display_name).toBe("x".repeat(60));
  });

  it("acepta el código con espacios y minúsculas", async () => {
    const email = uniqueEmail("signup-norm");
    const { data, error } = await publicClient().auth.signUp({
      email,
      password: TEST_PASSWORD,
      options: { data: { invite_code: ` ${LOCAL_INVITE_CODE.toLowerCase()} ` } },
    });
    expect(error).toBeNull();
    createdUserIds.push(data.user!.id);
  });

  it.each([
    ["incorrecto", "NO-EXISTE"],
    ["vacío", ""],
    ["desactivado", OFF_CODE],
  ])("rechaza código %s", async (_label, code) => {
    const email = uniqueEmail("signup-bad");
    const { error } = await publicClient().auth.signUp({
      email,
      password: TEST_PASSWORD,
      options: { data: { invite_code: code } },
    });
    expect(error?.message).toContain(INVALID);
    expect(await userIdByEmail(email)).toBeNull();
  });

  it("los usuarios del seed no tienen datos iniciales duplicados", async () => {
    for (const id of [DEMO, PREFS]) {
      const [{ count }] = await sql<[{ count: number }]>`
        select count(*)::int as count from public.accounts
        where user_id = ${id} and name = 'Efectivo'`;
      expect(count, `Efectivo de ${id}`).toBeLessThanOrEqual(1);
      const [profile] = await sql<[{ onboarded_at: Date | null }]>`
        select onboarded_at from public.profiles where user_id = ${id}`;
      expect(profile.onboarded_at, `onboarded_at de ${id}`).not.toBeNull();
    }
  });

  it("createTestUser quita los datos iniciales salvo keepDefaults", async () => {
    const bare = await createTestUser(uniqueEmail("signup-bare"));
    const kept = await createTestUser(uniqueEmail("signup-kept"), { keepDefaults: true });
    createdUserIds.push(bare.userId, kept.userId);

    const count = async (client: SupabaseClient<Database>, table: "accounts" | "categories") =>
      (await client.from(table).select("id")).data?.length;
    expect(await count(bare.client, "accounts")).toBe(0);
    expect(await count(bare.client, "categories")).toBe(0);
    expect(await count(kept.client, "accounts")).toBe(1);
    expect(await count(kept.client, "categories")).toBe(3);
  });

  it("invite_codes no se lee desde la app", async () => {
    const user = await createTestUser(uniqueEmail("signup-codes"));
    createdUserIds.push(user.userId);
    for (const client of [user.client, publicClient()]) {
      const { data, error } = await client.from("invite_codes" as never).select("*");
      expect(error !== null || (data as unknown[] | null)?.length === 0).toBe(true);
    }
  });
});
