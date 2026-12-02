import type { SupabaseClient } from "@supabase/supabase-js";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { addDays, currentStreak } from "@/lib/domain/habits";
import type { Database } from "@/lib/supabase/database.types";
import { adminClient, createTestUser, deleteTestUsers, uniqueEmail } from "./helpers";

type Client = SupabaseClient<Database>;
type TestUser = { client: Client; userId: string };

const TODAY = "2026-12-10";
const DEMO_USER_ID = "d0c0f1d0-0000-4000-8000-000000000001";
const DEMO_COOKING_ID = "d0c0f1d0-0000-4000-8000-0000000000e1";

async function createHabit(client: Client, name = "Hábito de prueba"): Promise<string> {
  const { data, error } = await client.from("habits").insert({ name }).select("id").single();
  if (error) throw error;
  return data.id;
}

async function createCategory(client: Client, kind: "income" | "expense" = "expense") {
  const { data, error } = await client
    .from("categories")
    .insert({ name: `Rubro ${kind}`, kind, color_index: 0 })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

async function linkCategory(client: Client, habitId: string, categoryId: string) {
  const { error } = await client
    .from("habit_categories")
    .insert({ habit_id: habitId, category_id: categoryId });
  if (error) throw error;
}

async function logDates(client: Client, habitId: string, dates: string[], done = true) {
  if (dates.length === 0) return;
  const { error } = await client
    .from("habit_logs")
    .insert(dates.map((date) => ({ habit_id: habitId, date, done })));
  if (error) throw error;
}

async function streak(client: Client, habitId: string, today = TODAY): Promise<number | null> {
  const { data, error } = await client.rpc("habit_streak", {
    p_habit_id: habitId,
    p_today: today,
  });
  if (error) throw error;
  return data;
}

/** `p_id` acepta null en SQL, pero los tipos generados lo piden como string. */
const NEW = null as unknown as string;

describe("Hábitos: esquema, RLS y funciones", () => {
  const createdUserIds: string[] = [];
  let userA: TestUser;
  let userB: TestUser;
  let habitB: string;
  let categoryB: string;

  beforeAll(async () => {
    userA = await createTestUser(uniqueEmail("habits-a"));
    createdUserIds.push(userA.userId);
    userB = await createTestUser(uniqueEmail("habits-b"));
    createdUserIds.push(userB.userId);
    habitB = await createHabit(userB.client, "Hábito de B");
    categoryB = await createCategory(userB.client);
    await linkCategory(userB.client, habitB, categoryB);
    await logDates(userB.client, habitB, [TODAY]);
  });

  afterAll(async () => {
    await deleteTestUsers(createdUserIds);
  });

  describe("RLS", () => {
    it("A no ve hábitos, vínculos ni logs de B", async () => {
      for (const table of ["habits", "habit_categories", "habit_logs"] as const) {
        const { data, error } = await userA.client.from(table).select("*");
        expect(error).toBeNull();
        expect(data).toEqual([]);
      }
      const { data } = await userB.client.from("habit_logs").select("habit_id");
      expect(data).toHaveLength(1);
    });

    it("A no puede insertar un log para el hábito de B", async () => {
      const { error } = await userA.client
        .from("habit_logs")
        .insert({ habit_id: habitB, date: "2026-12-09" });
      expect(error?.code).toBe("23503");
    });

    it("A no puede vincular su hábito a un rubro de B", async () => {
      const habitA = await createHabit(userA.client);
      const { error } = await userA.client
        .from("habit_categories")
        .insert({ habit_id: habitA, category_id: categoryB });
      expect(error?.code).toBe("23503");
    });
  });

  describe("privilegios", () => {
    it("anon no tiene acceso y authenticated tiene CRUD", async () => {
      const sql = postgres(inject("supabase").dbUrl, { max: 1 });
      try {
        for (const table of ["habits", "habit_categories", "habit_logs"]) {
          const [row] = await sql<
            { anon: boolean; sel: boolean; ins: boolean; upd: boolean; del: boolean }[]
          >`
            select
              has_table_privilege('anon', ${"public." + table}, 'select') as anon,
              has_table_privilege('authenticated', ${"public." + table}, 'select') as sel,
              has_table_privilege('authenticated', ${"public." + table}, 'insert') as ins,
              has_table_privilege('authenticated', ${"public." + table}, 'update') as upd,
              has_table_privilege('authenticated', ${"public." + table}, 'delete') as del`;
          expect(row).toEqual({ anon: false, sel: true, ins: true, upd: true, del: true });
        }
      } finally {
        await sql.end();
      }
    });
  });

  describe("privilegios de funciones", () => {
    it("anon no puede ejecutar habit_streak ni save_habit; authenticated sí", async () => {
      const sql = postgres(inject("supabase").dbUrl, { max: 1 });
      try {
        const [row] = await sql<
          { anon_streak: boolean; auth_streak: boolean; anon_save: boolean; auth_save: boolean }[]
        >`
          select
            has_function_privilege('anon', 'public.habit_streak(uuid, date)', 'execute') as anon_streak,
            has_function_privilege('authenticated', 'public.habit_streak(uuid, date)', 'execute') as auth_streak,
            has_function_privilege('anon', 'public.save_habit(uuid, text, uuid[])', 'execute') as anon_save,
            has_function_privilege('authenticated', 'public.save_habit(uuid, text, uuid[])', 'execute') as auth_save`;
        expect(row).toEqual({
          anon_streak: false,
          auth_streak: true,
          anon_save: false,
          auth_save: true,
        });
      } finally {
        await sql.end();
      }
    });
  });

  describe("restricciones", () => {
    it("el nombre de 41 caracteres viola el check", async () => {
      const { error } = await userA.client.from("habits").insert({ name: "x".repeat(41) });
      expect(error?.code).toBe("23514");
    });

    it("dos logs del mismo hábito y fecha violan la PK", async () => {
      const habit = await createHabit(userA.client);
      await logDates(userA.client, habit, [TODAY]);
      const { error } = await userA.client
        .from("habit_logs")
        .insert({ habit_id: habit, date: TODAY });
      expect(error?.code).toBe("23505");
    });

    it("borrar el hábito borra sus logs y vínculos", async () => {
      const habit = await createHabit(userA.client);
      const category = await createCategory(userA.client);
      await linkCategory(userA.client, habit, category);
      await logDates(userA.client, habit, [TODAY]);

      const { error } = await userA.client.from("habits").delete().eq("id", habit);
      expect(error).toBeNull();
      const logs = await userA.client.from("habit_logs").select("habit_id").eq("habit_id", habit);
      const links = await userA.client
        .from("habit_categories")
        .select("habit_id")
        .eq("habit_id", habit);
      expect(logs.data).toEqual([]);
      expect(links.data).toEqual([]);
    });

    it("borrar un rubro vinculado borra solo el vínculo", async () => {
      const habit = await createHabit(userA.client);
      const category = await createCategory(userA.client);
      await linkCategory(userA.client, habit, category);

      const { error } = await userA.client.from("categories").delete().eq("id", category);
      expect(error).toBeNull();
      const links = await userA.client
        .from("habit_categories")
        .select("habit_id")
        .eq("habit_id", habit);
      const habits = await userA.client.from("habits").select("id").eq("id", habit);
      expect(links.data).toEqual([]);
      expect(habits.data).toHaveLength(1);
    });
  });

  describe("save_habit", () => {
    it("crea con rubros de gasto, asigna sort_order y actualiza vínculos", async () => {
      const user = await createTestUser(uniqueEmail("habits-save"));
      createdUserIds.push(user.userId);
      const c1 = await createCategory(user.client);
      const c2 = await createCategory(user.client);

      const first = await user.client.rpc("save_habit", {
        p_id: NEW,
        p_name: "Cocinar",
        p_category_ids: [c1, c2],
      });
      expect(first.error).toBeNull();
      const firstId = first.data as string;
      const links = await user.client
        .from("habit_categories")
        .select("category_id")
        .eq("habit_id", firstId);
      expect(links.data).toHaveLength(2);
      const row = await user.client.from("habits").select("sort_order").eq("id", firstId).single();
      expect(row.data?.sort_order).toBe(0);

      const second = await user.client.rpc("save_habit", {
        p_id: NEW,
        p_name: "Leer",
        p_category_ids: [],
      });
      const secondRow = await user.client
        .from("habits")
        .select("sort_order")
        .eq("id", second.data as string)
        .single();
      expect(secondRow.data?.sort_order).toBe(1);

      const updated = await user.client.rpc("save_habit", {
        p_id: firstId,
        p_name: "Cocinar en casa",
        p_category_ids: [c1],
      });
      expect(updated.data).toBe(firstId);
      const after = await user.client
        .from("habit_categories")
        .select("category_id")
        .eq("habit_id", firstId);
      expect(after.data).toEqual([{ category_id: c1 }]);
      const renamed = await user.client.from("habits").select("name").eq("id", firstId).single();
      expect(renamed.data?.name).toBe("Cocinar en casa");
    });

    it("rechaza un rubro de ingreso con 22023", async () => {
      const income = await createCategory(userA.client, "income");
      const { error } = await userA.client.rpc("save_habit", {
        p_id: NEW,
        p_name: "Con ingreso",
        p_category_ids: [income],
      });
      expect(error?.code).toBe("22023");
    });

    it("un p_id de otro usuario devuelve null y no cambia nada", async () => {
      const { data, error } = await userA.client.rpc("save_habit", {
        p_id: habitB,
        p_name: "Secuestrado",
        p_category_ids: [],
      });
      expect(error).toBeNull();
      expect(data).toBeNull();
      const { data: row } = await userB.client
        .from("habits")
        .select("name")
        .eq("id", habitB)
        .single();
      expect(row?.name).toBe("Hábito de B");
      const { data: links } = await userB.client
        .from("habit_categories")
        .select("category_id")
        .eq("habit_id", habitB);
      expect(links).toHaveLength(1);
    });
  });

  describe("habit_streak", () => {
    it("cuenta la racha hasta ayer, suma hoy y se corta con done = false", async () => {
      const habit = await createHabit(userA.client);
      await logDates(
        userA.client,
        habit,
        [-3, -2, -1].map((n) => addDays(TODAY, n)),
      );
      expect(await streak(userA.client, habit)).toBe(3);

      await logDates(userA.client, habit, [TODAY]);
      expect(await streak(userA.client, habit)).toBe(4);

      const broken = await createHabit(userA.client);
      await logDates(
        userA.client,
        broken,
        [-3, -2].map((n) => addDays(TODAY, n)),
      );
      await logDates(userA.client, broken, [addDays(TODAY, -1)], false);
      expect(await streak(userA.client, broken)).toBe(0);
    });

    const CASES: [string, number[], string][] = [
      ["vacío", [], TODAY],
      ["solo hoy", [0], TODAY],
      ["solo ayer", [-1], TODAY],
      ["hueco en ayer", [0, -2, -3], TODAY],
      ["racha hasta ayer", [-1, -2, -3, -4], TODAY],
      ["racha con hoy", [0, -1, -2], TODAY],
      ["hueco a mitad", [-1, -2, -4, -5, -6], TODAY],
      ["solo antiguas", [-5, -6, -7], TODAY],
      ["30 días seguidos", Array.from({ length: 30 }, (_, i) => -i), TODAY],
      ["cambio de año", [0, -1, -2, -3], "2027-01-01"],
      ["cambio de año sin hoy", [-1, -2, -3], "2027-01-01"],
      ["cambio de año con hueco", [-1, -3], "2027-01-01"],
    ];

    it.each(CASES)("paridad con currentStreak: %s", async (_name, offsets, today) => {
      const habit = await createHabit(userA.client);
      const dates = offsets.map((n) => addDays(today, n));
      await logDates(userA.client, habit, dates);
      expect(await streak(userA.client, habit, today)).toBe(currentStreak(dates, today));
    });
  });

  describe("seed del demo", () => {
    it("tiene 5 hábitos (4 activos) y Cocinar en casa lleva 6 días", async () => {
      const admin = adminClient();
      const { data, error } = await admin
        .from("habits")
        .select("id, active")
        .eq("user_id", DEMO_USER_ID);
      expect(error).toBeNull();
      expect(data).toHaveLength(5);
      expect(data?.filter((h) => h.active)).toHaveLength(4);

      const { data: days, error: streakError } = await admin.rpc("habit_streak", {
        p_habit_id: DEMO_COOKING_ID,
      });
      expect(streakError).toBeNull();
      expect(days).toBe(6);
    });
  });
});
