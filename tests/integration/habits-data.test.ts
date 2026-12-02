import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fetchDoneLogs, fetchExpensesByCategory, fetchHabits } from "@/lib/data/habits-queries";
import { localDateOf } from "@/lib/domain/period";
import type { Database } from "@/lib/supabase/database.types";
import { adminClient, createTestUser, deleteTestUsers, uniqueEmail } from "./helpers";

type Client = SupabaseClient<Database>;

describe("Datos de hábitos", () => {
  const createdUserIds: string[] = [];
  let client: Client;
  let userId: string;
  let accountId: string;
  let expenseCat: string;
  let otherExpenseCat: string;
  let incomeCat: string;
  let activeHabit: string;
  let archivedHabit: string;

  async function category(kind: "income" | "expense", name: string): Promise<string> {
    const { data, error } = await client
      .from("categories")
      .insert({ name, kind, color_index: 0 })
      .select("id")
      .single();
    if (error) throw error;
    return data.id;
  }

  beforeAll(async () => {
    const user = await createTestUser(uniqueEmail("habits-data"));
    createdUserIds.push(user.userId);
    client = user.client;
    userId = user.userId;

    const { data: account, error: accountError } = await client
      .from("accounts")
      .insert({ name: "Cuenta", type: "cash", initial_balance_cents: 0 })
      .select("id")
      .single();
    if (accountError) throw accountError;
    accountId = account.id;
    expenseCat = await category("expense", "Comida");
    otherExpenseCat = await category("expense", "Taxis");
    incomeCat = await category("income", "Sueldo");

    const { data: habits, error } = await client
      .from("habits")
      .insert([
        { name: "Activo", sort_order: 0, active: true },
        { name: "Archivado", sort_order: 1, active: false },
      ])
      .select("id, name");
    if (error) throw error;
    activeHabit = habits.find((h) => h.name === "Activo")!.id;
    archivedHabit = habits.find((h) => h.name === "Archivado")!.id;
    const { error: linkError } = await client
      .from("habit_categories")
      .insert({ habit_id: activeHabit, category_id: expenseCat });
    if (linkError) throw linkError;
  });

  afterAll(async () => {
    await deleteTestUsers(createdUserIds);
  });

  it("fetchHabits omite archivados por defecto y trae categoryIds", async () => {
    const habits = await fetchHabits(client);
    expect(habits).toHaveLength(1);
    expect(habits[0]).toMatchObject({
      id: activeHabit,
      name: "Activo",
      active: true,
      sortOrder: 0,
      categoryIds: [expenseCat],
    });
    expect(habits[0]?.createdOn).toBe(localDateOf(new Date()));

    const all = await fetchHabits(client, { includeInactive: true });
    expect(all.map((h) => h.id)).toEqual([activeHabit, archivedHabit]);
  });

  it("fetchDoneLogs pagina más de 1000 logs y omite done = false", async () => {
    expect(await fetchDoneLogs(client, [])).toEqual([]);

    const start = Date.UTC(2020, 0, 1);
    const rows = Array.from({ length: 1005 }, (_, i) => ({
      habit_id: activeHabit,
      date: new Date(start + i * 86_400_000).toISOString().slice(0, 10),
      done: true,
      user_id: userId,
    }));
    const admin = adminClient();
    const { error } = await admin.from("habit_logs").insert(rows);
    if (error) throw error;
    const { error: falseError } = await admin
      .from("habit_logs")
      .insert({ habit_id: activeHabit, date: "2019-01-01", done: false, user_id: userId });
    if (falseError) throw falseError;

    const logs = await fetchDoneLogs(client, [activeHabit]);
    expect(logs).toHaveLength(1005);
    expect(logs.every((l) => l.habitId === activeHabit)).toBe(true);
    expect(logs.some((l) => l.date === "2019-01-01")).toBe(false);
  });

  it("fetchExpensesByCategory omite ingresos y otros rubros", async () => {
    const tx = (categoryId: string, kind: "income" | "expense", amount: number) => ({
      account_id: accountId,
      category_id: categoryId,
      kind,
      amount_cents: amount,
      occurred_at: "2026-12-05T18:00:00Z",
      user_id: userId,
    });
    const { error } = await client
      .from("transactions")
      .insert([
        tx(expenseCat, "expense", 15000),
        tx(otherExpenseCat, "expense", 9900),
        tx(incomeCat, "income", 500000),
      ]);
    if (error) throw error;

    const rows = await fetchExpensesByCategory(client, [expenseCat, incomeCat], {
      from: "2026-12-01T00:00:00Z",
      to: "2026-12-31T00:00:00Z",
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ categoryId: expenseCat, amountCents: 15000 });
    expect(new Date(rows[0]!.occurredAt).toISOString()).toBe("2026-12-05T18:00:00.000Z");
    expect(await fetchExpensesByCategory(client, [], { from: "a", to: "b" })).toEqual([]);
  });

  it("el mismo upsert de log lanzado dos veces deja una fila", async () => {
    const upsert = () =>
      client
        .from("habit_logs")
        .upsert(
          { habit_id: archivedHabit, date: "2026-12-01", done: true },
          { onConflict: "habit_id,date" },
        );
    const [a, b] = await Promise.all([upsert(), upsert()]);
    expect(a.error).toBeNull();
    expect(b.error).toBeNull();
    const { data } = await client.from("habit_logs").select("date").eq("habit_id", archivedHabit);
    expect(data).toHaveLength(1);
  });
});
