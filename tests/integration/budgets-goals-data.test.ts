import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fetchBudgets, isBudgetableCategory } from "@/lib/data/budgets-queries";
import { fetchContributions, fetchGoals } from "@/lib/data/goals-queries";
import { fetchTransactionRows } from "@/lib/data/transactions-queries";
import type { Database } from "@/lib/supabase/database.types";
import { adminClient, createTestUser, deleteTestUsers, uniqueEmail } from "./helpers";

type Client = SupabaseClient<Database>;

describe("Datos de presupuestos y metas", () => {
  const createdUserIds: string[] = [];
  let a: Client;
  let b: Client;
  let aId: string;
  let expenseCat: string;
  let archivedCat: string;
  let incomeCat: string;
  let bCat: string;
  let goalId: string;
  let archivedGoalId: string;
  let accountId: string;

  async function category(c: Client, kind: "income" | "expense", name: string, archived = false) {
    const { data, error } = await c
      .from("categories")
      .insert({ name, kind, color_index: 0, archived })
      .select("id")
      .single();
    if (error) throw error;
    return data.id;
  }

  beforeAll(async () => {
    const ua = await createTestUser(uniqueEmail("bg-a"));
    const ub = await createTestUser(uniqueEmail("bg-b"));
    createdUserIds.push(ua.userId, ub.userId);
    a = ua.client;
    b = ub.client;
    aId = ua.userId;
    expenseCat = await category(a, "expense", "Comida");
    archivedCat = await category(a, "expense", "Vieja", true);
    incomeCat = await category(a, "income", "Sueldo");
    bCat = await category(b, "expense", "De B");
    const acc = await a
      .from("accounts")
      .insert({ name: "Débito", type: "debit" })
      .select("id")
      .single();
    if (acc.error) throw acc.error;
    accountId = acc.data.id;

    const goals = await a
      .from("goals")
      .insert([
        { name: "Viaje", target_cents: 1000000, target_date: "2027-06-30", archived: false },
        { name: "Vieja", target_cents: 500000, target_date: "2027-01-31", archived: true },
      ])
      .select("id, name");
    if (goals.error) throw goals.error;
    goalId = goals.data.find((g) => g.name === "Viaje")!.id;
    archivedGoalId = goals.data.find((g) => g.name === "Vieja")!.id;
  });

  afterAll(async () => {
    await deleteTestUsers(createdUserIds);
  });

  it("fetchBudgets mapea las filas", async () => {
    const { error } = await a.from("budgets").insert([
      { category_id: expenseCat, period_type: "quincena", limit_cents: 300000 },
      { category_id: expenseCat, period_type: "mes", limit_cents: 650000 },
    ]);
    if (error) throw error;
    const rows = await fetchBudgets(a);
    expect(rows).toHaveLength(2);
    expect(rows).toContainEqual({
      categoryId: expenseCat,
      periodType: "quincena",
      limitCents: 300000,
    });
    expect(rows).toContainEqual({ categoryId: expenseCat, periodType: "mes", limitCents: 650000 });
    expect(await fetchBudgets(b)).toEqual([]);
  });

  it("el upsert por (user, rubro, periodo) reemplaza el límite", async () => {
    const opts = { onConflict: "user_id,category_id,period_type" };
    const { error } = await a
      .from("budgets")
      .upsert({ category_id: expenseCat, period_type: "quincena", limit_cents: 400000 }, opts);
    if (error) throw error;
    const rows = await fetchBudgets(a);
    expect(rows.filter((r) => r.periodType === "quincena")).toEqual([
      { categoryId: expenseCat, periodType: "quincena", limitCents: 400000 },
    ]);
  });

  it("A no puede presupuestar un rubro de B ni tocar su fila", async () => {
    const opts = { onConflict: "user_id,category_id,period_type" };
    const own = await b
      .from("budgets")
      .upsert({ category_id: bCat, period_type: "mes", limit_cents: 111100 }, opts);
    expect(own.error).toBeNull();

    const { error } = await a
      .from("budgets")
      .upsert({ category_id: bCat, period_type: "mes", limit_cents: 999900 }, opts);
    expect(error?.code).toBe("23503");

    const { data } = await adminClient()
      .from("budgets")
      .select("user_id, limit_cents")
      .eq("category_id", bCat);
    expect(data).toHaveLength(1);
    expect(data![0]).toMatchObject({ limit_cents: 111100 });
    expect(data![0]!.user_id).not.toBe(aId);
  });

  it("isBudgetableCategory: solo gasto y no archivado", async () => {
    expect(await isBudgetableCategory(a, expenseCat)).toBe(true);
    expect(await isBudgetableCategory(a, incomeCat)).toBe(false);
    expect(await isBudgetableCategory(a, archivedCat)).toBe(false);
    expect(await isBudgetableCategory(a, bCat)).toBe(false);
  });

  it("fetchGoals ordena por creación, oculta archivadas y trae createdOn", async () => {
    const active = await fetchGoals(a);
    expect(active.map((g) => g.id)).toEqual([goalId]);
    expect(active[0]).toMatchObject({
      name: "Viaje",
      targetCents: 1000000,
      targetDate: "2027-06-30",
      archived: false,
    });
    expect(active[0]!.createdOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const all = await fetchGoals(a, { includeArchived: true });
    expect(all.map((g) => g.id).sort()).toEqual([goalId, archivedGoalId].sort());
  });

  it("fetchContributions pagina más de 1000 filas y filtra por fecha local", async () => {
    const rows = Array.from({ length: 1005 }, (_, i) => ({
      goal_id: goalId,
      amount_cents: 100,
      contributed_at: i < 5 ? "2026-11-30" : "2026-12-01",
    }));
    const { error } = await adminClient()
      .from("goal_contributions")
      .insert(rows.map((r) => ({ ...r, user_id: aId })));
    if (error) throw error;

    const all = await fetchContributions(a, { goalIds: [goalId] });
    expect(all).toHaveLength(1005);
    expect(new Set(all.map((c) => c.id)).size).toBe(1005);
    expect(all[0]).toMatchObject({ goalId, amountCents: 100 });

    const from = await fetchContributions(a, { from: "2026-12-01" });
    expect(from).toHaveLength(1000);
    const to = await fetchContributions(a, { to: "2026-11-30" });
    expect(to).toHaveLength(5);
    const both = await fetchContributions(a, { from: "2026-11-30", to: "2026-11-30" });
    expect(both).toHaveLength(5);
  });

  it("goalIds vacío devuelve [] sin consultar", async () => {
    const boom = new Proxy(
      {},
      {
        get: () => {
          throw new Error("no debe consultar");
        },
      },
    ) as Client;
    expect(await fetchContributions(boom, { goalIds: [] })).toEqual([]);
  });

  it("fetchTransactionRows trae categoryId", async () => {
    const { error } = await a.from("transactions").insert({
      category_id: expenseCat,
      account_id: accountId,
      kind: "expense",
      source: "web",
      amount_cents: 500,
      occurred_at: "2026-12-05T18:00:00Z",
    });
    if (error) throw error;
    const rows = await fetchTransactionRows(a, {
      from: "2026-12-01T06:00:00.000Z",
      to: "2026-12-16T06:00:00.000Z",
    });
    expect(rows[0]?.categoryId).toBe(expenseCat);
  });
});
