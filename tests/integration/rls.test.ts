import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import { createTestUser, deleteTestUsers, uniqueEmail } from "./helpers";

type Client = SupabaseClient<Database>;

/** Inserta cuenta, rubro de gasto y un movimiento como el usuario dado. */
async function seedOwnData(client: Client) {
  const { data: account, error: accountError } = await client
    .from("accounts")
    .insert({ name: "Cuenta de prueba", type: "debit" })
    .select("id")
    .single();
  if (accountError) throw accountError;

  const { data: category, error: categoryError } = await client
    .from("categories")
    .insert({ name: "Rubro de prueba", kind: "expense", color_index: 0 })
    .select("id")
    .single();
  if (categoryError) throw categoryError;

  const { data: transaction, error: transactionError } = await client
    .from("transactions")
    .insert({
      account_id: account.id,
      category_id: category.id,
      amount_cents: 14550,
      kind: "expense",
      note: "nota de B",
    })
    .select("id")
    .single();
  if (transactionError) throw transactionError;

  return { accountId: account.id, categoryId: category.id, transactionId: transaction.id };
}

describe("RLS y esquema inicial", () => {
  const createdUserIds: string[] = [];
  let userA: { client: Client; userId: string };
  let userB: { client: Client; userId: string };
  let dataB: Awaited<ReturnType<typeof seedOwnData>>;

  beforeAll(async () => {
    userA = await createTestUser(uniqueEmail("rls-a"));
    createdUserIds.push(userA.userId);
    userB = await createTestUser(uniqueEmail("rls-b"));
    createdUserIds.push(userB.userId);
    dataB = await seedOwnData(userB.client);
  });

  afterAll(async () => {
    await deleteTestUsers(createdUserIds);
  });

  it("todas las tablas de public tienen RLS", async () => {
    const sql = postgres(inject("supabase").dbUrl, { max: 1 });
    try {
      const withoutRls = await sql`
        select tablename from pg_tables
        where schemaname = 'public' and not rowsecurity`;
      const [{ count }] = await sql<[{ count: number }]>`
        select count(*)::int as count from pg_tables where schemaname = 'public'`;

      expect(withoutRls.map((row) => row.tablename)).toEqual([]);
      expect(count).toBeGreaterThanOrEqual(4);
    } finally {
      await sql.end();
    }
  });

  it("usuario A no ve movimientos de B", async () => {
    const { data: visible, error } = await userA.client.from("transactions").select("id");
    expect(error).toBeNull();
    expect(visible).toEqual([]);

    const { data: updated, error: updateError } = await userA.client
      .from("transactions")
      .update({ note: "hackeado por A" })
      .eq("id", dataB.transactionId)
      .select("id");
    expect(updateError).toBeNull();
    expect(updated).toEqual([]);

    const { data: own } = await userB.client
      .from("transactions")
      .select("note")
      .eq("id", dataB.transactionId)
      .single();
    expect(own?.note).toBe("nota de B");
  });

  it("ui_prefs: A no lee ni escribe el de B, y anon no tiene privilegios", async () => {
    const { error: insertError } = await userB.client
      .from("ui_prefs")
      .insert({ screen: "inicio", window_order: ["a", "b"], minimized: ["b"] });
    expect(insertError).toBeNull();

    const { data: visible, error } = await userA.client.from("ui_prefs").select("*");
    expect(error).toBeNull();
    expect(visible).toEqual([]);

    const { data: updated } = await userA.client
      .from("ui_prefs")
      .update({ window_order: ["hackeado"] })
      .eq("user_id", userB.userId)
      .select("user_id");
    expect(updated).toEqual([]);

    const { error: forgedError } = await userA.client
      .from("ui_prefs")
      .insert({ user_id: userB.userId, screen: "inicio" });
    expect(forgedError?.code).toBe("42501");

    const { data: own } = await userB.client.from("ui_prefs").select("window_order").single();
    expect(own?.window_order).toEqual(["a", "b"]);

    const { apiUrl, publishableKey } = inject("supabase");
    const anon = createClient<Database>(apiUrl, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const { error: anonError } = await anon.from("ui_prefs").select("*");
    expect(anonError?.code).toBe("42501");
  });

  it("A no puede ligar sus movimientos a la cuenta de B", async () => {
    const { data: categoryA } = await userA.client
      .from("categories")
      .insert({ name: "Rubro de A", kind: "expense", color_index: 1 })
      .select("id")
      .single();

    const { error } = await userA.client.from("transactions").insert({
      account_id: dataB.accountId,
      category_id: categoryA!.id,
      amount_cents: 100,
      kind: "expense",
    });
    expect(error?.code).toBe("23503");
  });

  it("amount_cents debe ser > 0", async () => {
    const { error } = await userB.client.from("transactions").insert({
      account_id: dataB.accountId,
      category_id: dataB.categoryId,
      amount_cents: 0,
      kind: "expense",
    });
    expect(error?.code).toBe("23514");
  });

  it.each(["budgets", "goals", "goal_contributions"])(
    "anon no tiene privilegios sobre %s",
    async (table) => {
      const sql = postgres(inject("supabase").dbUrl, { max: 1 });
      try {
        const [{ allowed }] = await sql<[{ allowed: boolean }]>`
          select has_table_privilege('anon', ${"public." + table}, 'select') as allowed`;
        expect(allowed).toBe(false);
      } finally {
        await sql.end();
      }
    },
  );

  it.each([
    ["2026-02-20", "quincena", "2026-02-16", "2026-02-28"],
    ["2028-02-20", "quincena", "2028-02-16", "2028-02-29"],
    ["2026-12-15", "quincena", "2026-12-01", "2026-12-15"],
    ["2026-12-16", "quincena", "2026-12-16", "2026-12-31"],
    ["2026-12-31", "mes", "2026-12-01", "2026-12-31"],
    ["2028-02-01", "mes", "2028-02-01", "2028-02-29"],
  ])("period_bounds(%s, %s) → %s..%s", async (d, periodType, start, end) => {
    const { data, error } = await userA.client.rpc("period_bounds", {
      d,
      period_type: periodType,
    });
    expect(error).toBeNull();
    expect(data).toEqual([{ start_date: start, end_date: end }]);
  });
});
