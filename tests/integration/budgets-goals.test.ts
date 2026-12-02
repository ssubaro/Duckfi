import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { budgetLines } from "@/lib/domain/budgets";
import { goalProjection } from "@/lib/domain/goals";
import { periodContaining, todayLocal, localDateOf } from "@/lib/domain/period";
import type { Database } from "@/lib/supabase/database.types";
import { adminClient, createTestUser, deleteTestUsers, uniqueEmail } from "./helpers";

type Client = SupabaseClient<Database>;

const DEMO = "d0c0f1d0-0000-4000-8000-000000000001";
const COMIDA = "d0c0f1d0-0000-4000-8000-0000000000c1";
const TRANSPORTE = "d0c0f1d0-0000-4000-8000-0000000000c2";
const FONDO = "d0c0f1d0-0000-4000-8000-0000000000f1";
const VIAJE = "d0c0f1d0-0000-4000-8000-0000000000f2";

describe("Presupuestos, metas y aportes", () => {
  const createdUserIds: string[] = [];
  let a: Client;
  let b: Client;
  let categoryA: string;
  let categoryB: string;
  let goalB: string;

  beforeAll(async () => {
    const userA = await createTestUser(uniqueEmail("bg-a"));
    const userB = await createTestUser(uniqueEmail("bg-b"));
    createdUserIds.push(userA.userId, userB.userId);
    a = userA.client;
    b = userB.client;

    const mk = async (client: Client, name: string) => {
      const { data, error } = await client
        .from("categories")
        .insert({ name, kind: "expense", color_index: 0 })
        .select("id")
        .single();
      if (error) throw error;
      return data.id;
    };
    categoryA = await mk(a, "Rubro A");
    categoryB = await mk(b, "Rubro B");

    const { error: budgetError } = await b
      .from("budgets")
      .insert({ category_id: categoryB, period_type: "quincena", limit_cents: 1000 });
    if (budgetError) throw budgetError;
    const { data: goal, error: goalError } = await b
      .from("goals")
      .insert({ name: "Meta de B", target_cents: 5000, target_date: "2030-01-01" })
      .select("id")
      .single();
    if (goalError) throw goalError;
    goalB = goal.id;
    const { error: contributionError } = await b
      .from("goal_contributions")
      .insert({ goal_id: goalB, amount_cents: 100 });
    if (contributionError) throw contributionError;
  });

  afterAll(async () => {
    await deleteTestUsers(createdUserIds);
  });

  describe("RLS", () => {
    it("A no ve presupuestos, metas ni aportes de B", async () => {
      for (const table of ["budgets", "goals", "goal_contributions"] as const) {
        const { data, error } = await a.from(table).select("id");
        expect(error).toBeNull();
        expect(data).toEqual([]);
      }
    });

    it("A no puede presupuestar el rubro de B ni aportar a la meta de B", async () => {
      const { error: budgetError } = await a
        .from("budgets")
        .insert({ category_id: categoryB, period_type: "quincena", limit_cents: 1000 });
      expect(budgetError?.code).toBe("23503");

      const { error: contributionError } = await a
        .from("goal_contributions")
        .insert({ goal_id: goalB, amount_cents: 100 });
      expect(contributionError?.code).toBe("23503");
    });
  });

  describe("restricciones", () => {
    it.each([0, 100000001])("limit_cents = %i viola el check", async (limit) => {
      const { error } = await a
        .from("budgets")
        .insert({ category_id: categoryA, period_type: "quincena", limit_cents: limit });
      expect(error?.code).toBe("23514");
    });

    it("period_type fuera de quincena/mes viola el check", async () => {
      const { error } = await a
        .from("budgets")
        .insert({ category_id: categoryA, period_type: "semana", limit_cents: 1000 });
      expect(error?.code).toBe("23514");
    });

    it("no se repite rubro y tipo", async () => {
      const row = { category_id: categoryA, period_type: "mes", limit_cents: 1000 };
      expect((await a.from("budgets").insert(row)).error).toBeNull();
      const { error } = await a.from("budgets").insert(row);
      expect(error?.code).toBe("23505");
    });

    it("nombre de meta de 41 caracteres viola el check", async () => {
      const { error } = await a
        .from("goals")
        .insert({ name: "x".repeat(41), target_cents: 1000, target_date: "2030-01-01" });
      expect(error?.code).toBe("23514");
    });

    it("amount_cents = 0 viola el check", async () => {
      const { data: goal } = await a
        .from("goals")
        .insert({ name: "Meta", target_cents: 1000, target_date: "2030-01-01" })
        .select("id")
        .single();
      const { error } = await a
        .from("goal_contributions")
        .insert({ goal_id: goal!.id, amount_cents: 0 });
      expect(error?.code).toBe("23514");
    });
  });

  describe("borrados en cascada", () => {
    it("borrar un rubro borra sus presupuestos", async () => {
      const { data: cat } = await a
        .from("categories")
        .insert({ name: "Efímero", kind: "expense", color_index: 1 })
        .select("id")
        .single();
      const { error: setupError } = await a
        .from("budgets")
        .insert({ category_id: cat!.id, period_type: "quincena", limit_cents: 500 });
      expect(setupError).toBeNull();
      const { error } = await a.from("categories").delete().eq("id", cat!.id);
      expect(error).toBeNull();
      const { data } = await a.from("budgets").select("id").eq("category_id", cat!.id);
      expect(data).toEqual([]);
    });

    it("borrar una meta borra sus aportes", async () => {
      const { data: goal } = await a
        .from("goals")
        .insert({ name: "Efímera", target_cents: 1000, target_date: "2030-01-01" })
        .select("id")
        .single();
      const { error: setupError } = await a
        .from("goal_contributions")
        .insert({ goal_id: goal!.id, amount_cents: 100 });
      expect(setupError).toBeNull();
      const { error } = await a.from("goals").delete().eq("id", goal!.id);
      expect(error).toBeNull();
      const { data } = await a.from("goal_contributions").select("id").eq("goal_id", goal!.id);
      expect(data).toEqual([]);
    });
  });

  describe("seed del demo", () => {
    const admin = adminClient();
    const today = todayLocal();

    it("tiene 4 presupuestos, 2 metas y 12 aportes", async () => {
      const { data: budgets } = await admin
        .from("budgets")
        .select("category_id, period_type, limit_cents")
        .eq("user_id", DEMO);
      expect(budgets).toHaveLength(4);
      expect(budgets!.filter((r) => r.period_type === "mes")).toHaveLength(1);
      const { data: goals } = await admin.from("goals").select("id").eq("user_id", DEMO);
      expect(goals).toHaveLength(2);
      const { count } = await admin
        .from("goal_contributions")
        .select("id", { count: "exact", head: true })
        .eq("user_id", DEMO);
      expect(count).toBe(12);
    });

    it("proyecta a tiempo el Fondo de emergencia y tarde el Viaje a Oaxaca", async () => {
      const { data: goals } = await admin
        .from("goals")
        .select("id, target_cents, target_date")
        .eq("user_id", DEMO);
      const { data: contributions } = await admin
        .from("goal_contributions")
        .select("goal_id, amount_cents, contributed_at")
        .eq("user_id", DEMO);
      const status = (id: string) => {
        const g = goals!.find((x) => x.id === id)!;
        return goalProjection({
          targetCents: g.target_cents,
          targetDate: g.target_date,
          today,
          contributions: contributions!
            .filter((c) => c.goal_id === id)
            .map((c) => ({ date: c.contributed_at, amountCents: c.amount_cents })),
        }).status;
      };
      expect(status(FONDO)).toBe("on-time");
      expect(status(VIAJE)).toBe("late");
    });

    it("Comida excedida y Transporte cerca cuando hay gasto en la quincena actual", async () => {
      const period = periodContaining(today, "quincena");
      const { data: txs } = await admin
        .from("transactions")
        .select("category_id, amount_cents, occurred_at")
        .eq("user_id", DEMO)
        .eq("kind", "expense")
        .in("category_id", [COMIDA, TRANSPORTE]);
      const spent = new Map<string, number>();
      for (const t of txs!) {
        const day = localDateOf(t.occurred_at);
        if (day >= period.start && day <= period.end) {
          spent.set(t.category_id, (spent.get(t.category_id) ?? 0) + t.amount_cents);
        }
      }
      const { data: rows } = await admin
        .from("budgets")
        .select("category_id, period_type, limit_cents")
        .eq("user_id", DEMO);
      const lines = budgetLines({
        rows: rows!.map((r) => ({
          categoryId: r.category_id,
          periodType: r.period_type as "quincena" | "mes",
          limitCents: r.limit_cents,
        })),
        categories: [
          { id: COMIDA, name: "Comida", colorIndex: 0, archived: false },
          { id: TRANSPORTE, name: "Transporte", colorIndex: 1, archived: false },
        ],
        spentByCategory: spent,
        type: "quincena",
      });
      if (spent.get(COMIDA)) {
        expect(lines.find((l) => l.categoryId === COMIDA)?.status).toBe("excedido");
      }
      if (spent.get(TRANSPORTE)) {
        expect(lines.find((l) => l.categoryId === TRANSPORTE)?.status).toBe("cerca");
      }
    });
  });
});
