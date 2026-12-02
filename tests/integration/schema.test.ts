import type { SupabaseClient } from "@supabase/supabase-js";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import { adminClient, createTestUser, deleteTestUsers, uniqueEmail } from "./helpers";

type Client = SupabaseClient<Database>;

async function seedBase(client: Client, kind: "expense" | "income" = "expense") {
  const { data: account, error: accountError } = await client
    .from("accounts")
    .insert({ name: "Cuenta de prueba", type: "debit" })
    .select("id")
    .single();
  if (accountError) throw accountError;
  const { data: category, error: categoryError } = await client
    .from("categories")
    .insert({ name: "Rubro de prueba", kind, color_index: 0 })
    .select("id")
    .single();
  if (categoryError) throw categoryError;
  return { accountId: account.id, categoryId: category.id };
}

describe("endurecimiento del esquema (F1)", () => {
  const createdUserIds: string[] = [];

  afterAll(async () => {
    await deleteTestUsers(createdUserIds);
  });

  it("crea el perfil al dar de alta un usuario", async () => {
    const { userId } = await createTestUser(uniqueEmail("schema-profile"));
    createdUserIds.push(userId);
    const { data, error } = await adminClient().from("profiles").select("*").eq("user_id", userId);
    expect(error).toBeNull();
    expect(data).toHaveLength(1);
    expect(data?.[0]).toMatchObject({ user_id: userId, theme: "auto", default_period: "quincena" });
  });

  it("un perfil nuevo abre en modo privado", async () => {
    const { userId } = await createTestUser(uniqueEmail("schema-private"));
    createdUserIds.push(userId);
    const { data, error } = await adminClient()
      .from("profiles")
      .select("private_on_open, period_budget_cents")
      .eq("user_id", userId)
      .single();
    expect(error).toBeNull();
    expect(data).toEqual({ private_on_open: true, period_budget_cents: null });
  });

  it("period_budget_cents rechaza 0 y más de $1,000,000", async () => {
    const { client, userId } = await createTestUser(uniqueEmail("schema-budget"));
    createdUserIds.push(userId);
    for (const bad of [0, 100000001]) {
      const { error } = await client
        .from("profiles")
        .update({ period_budget_cents: bad })
        .eq("user_id", userId);
      expect(error?.code).toBe("23514");
    }
    const { error } = await client
      .from("profiles")
      .update({ period_budget_cents: 100000000 })
      .eq("user_id", userId);
    expect(error).toBeNull();
  });

  it("el demo tiene presupuesto y abre sin privado", async () => {
    const { data, error } = await adminClient()
      .from("profiles")
      .select("period_budget_cents, private_on_open")
      .eq("user_id", "d0c0f1d0-0000-4000-8000-000000000001")
      .single();
    expect(error).toBeNull();
    expect(data).toEqual({ period_budget_cents: 600000, private_on_open: false });
  });

  it("el usuario prefs tiene presupuesto y abre sin privado", async () => {
    const { data, error } = await adminClient()
      .from("profiles")
      .select("private_on_open, period_budget_cents")
      .eq("user_id", "d0c0f1d0-0000-4000-8000-000000000002")
      .single();
    expect(error).toBeNull();
    expect(data).toEqual({ private_on_open: false, period_budget_cents: 600000 });
  });

  it("el perfil del demo conserva su cuenta por defecto", async () => {
    const { data, error } = await adminClient()
      .from("profiles")
      .select("default_account_id")
      .eq("user_id", "d0c0f1d0-0000-4000-8000-000000000001")
      .single();
    expect(error).toBeNull();
    expect(data?.default_account_id).toBe("d0c0f1d0-0000-4000-8000-0000000000a2");
  });

  describe("transactions", () => {
    let a: { client: Client; userId: string };
    let b: { client: Client; userId: string };
    let baseA: Awaited<ReturnType<typeof seedBase>>;
    let baseB: Awaited<ReturnType<typeof seedBase>>;

    beforeAll(async () => {
      a = await createTestUser(uniqueEmail("schema-a"));
      createdUserIds.push(a.userId);
      b = await createTestUser(uniqueEmail("schema-b"));
      createdUserIds.push(b.userId);
      baseA = await seedBase(a.client);
      baseB = await seedBase(b.client);
    });

    const insert = (client: Client, base: typeof baseA, key: string, kind = "expense") =>
      client.from("transactions").insert({
        account_id: base.accountId,
        category_id: base.categoryId,
        amount_cents: 1000,
        kind,
        idempotency_key: key,
      });

    it("idempotency_key es única por usuario, no global", async () => {
      expect((await insert(a.client, baseA, "k-1")).error).toBeNull();
      expect((await insert(b.client, baseB, "k-1")).error).toBeNull();
      const dup = await insert(a.client, baseA, "k-1");
      expect(dup.error?.code).toBe("23505");
    });

    it("rechaza un movimiento cuyo kind no coincide con el rubro", async () => {
      const { error } = await insert(a.client, baseA, "k-kind", "income");
      expect(error?.code).toBe("23514");
    });

    it("rechaza cambiar el kind de un movimiento existente a uno distinto del rubro", async () => {
      const { error: insertError } = await insert(a.client, baseA, "k-upd");
      expect(insertError).toBeNull();
      const { error } = await a.client
        .from("transactions")
        .update({ kind: "income" })
        .eq("idempotency_key", "k-upd");
      expect(error?.code).toBe("23514");
    });
  });

  it("anon no tiene privilegios de tabla; authenticated sí", async () => {
    const sql = postgres(inject("supabase").dbUrl, { max: 1 });
    try {
      for (const table of ["profiles", "accounts", "categories", "transactions"]) {
        const [row] = await sql<[{ anon: boolean }]>`
          select has_table_privilege('anon', ${"public." + table}, 'select') as anon`;
        expect(row.anon, `anon select ${table}`).toBe(false);
        for (const priv of ["select", "insert", "update", "delete"]) {
          const [auth] = await sql<[{ ok: boolean }]>`
            select has_table_privilege('authenticated', ${"public." + table}, ${priv}) as ok`;
          expect(auth.ok, `authenticated ${priv} ${table}`).toBe(true);
        }
      }
    } finally {
      await sql.end();
    }
  });
});
