import { createClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, inject, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import { createTestUser, deleteTestUsers, uniqueEmail } from "./helpers";
import { closeDb, db } from "./scheduled-helpers";

const ids: string[] = [];
afterAll(async () => {
  await deleteTestUsers(ids);
  await closeDb();
});

const BASIC_EXP = ["Comida", "Transporte", "Casa", "Salud", "Salidas", "Otros"];
const BASIC_INC = ["Sueldo", "Extras"];
const HOME_EXP = ["Súper", "Comida fuera", "Casa", "Hijos y escuela", "Transporte", "Otros"];

async function setup() {
  const user = await createTestUser(uniqueEmail("welcome-tpl"), { keepDefaults: true });
  ids.push(user.userId);
  return user;
}
type Ctx = Awaited<ReturnType<typeof setup>>;

async function cats(u: Ctx) {
  const { data, error } = await u.client
    .from("categories")
    .select("id, name, kind, color_index, archived")
    .eq("archived", false)
    .order("created_at")
    .order("name");
  if (error) throw error;
  return data;
}
const byName = (rows: Awaited<ReturnType<typeof cats>>, name: string) =>
  rows.find((c) => c.name === name);

function apply(u: Ctx, expenses: string[], incomes: string[]) {
  return u.client.rpc("apply_category_template", { p_expenses: expenses, p_incomes: incomes });
}
async function applyOk(u: Ctx, expenses: string[], incomes: string[]) {
  const r = await apply(u, expenses, incomes);
  if (r.error) throw r.error;
}

describe("apply_category_template", () => {
  it("sin movimientos: reemplaza los rubros iniciales y reusa Comida, Otros y Sueldo", async () => {
    const u = await setup();
    const before = await cats(u);
    await applyOk(u, BASIC_EXP, BASIC_INC);
    const after = await cats(u);

    for (const n of ["Comida", "Otros", "Sueldo"]) {
      expect(byName(after, n)?.id).toBe(byName(before, n)?.id);
    }
    const exp = after.filter((c) => c.kind === "expense");
    const inc = after.filter((c) => c.kind === "income");
    expect(exp.map((c) => c.name).sort()).toEqual([...BASIC_EXP].sort());
    expect(inc.map((c) => c.name).sort()).toEqual([...BASIC_INC].sort());
    for (const [i, n] of BASIC_EXP.entries()) expect(byName(exp, n)?.color_index).toBe(i);
    for (const [i, n] of BASIC_INC.entries()) expect(byName(inc, n)?.color_index).toBe(i);
  });

  it("acepta hasta 12 gastos y repite los 6 colores en orden", async () => {
    const u = await setup();
    const names = [...BASIC_EXP, "Mascotas", "Gym", "Viajes", "Regalos", "Libros", "Café"];
    await applyOk(u, names, BASIC_INC);
    const exp = (await cats(u)).filter((c) => c.kind === "expense");
    expect(exp).toHaveLength(12);
    for (const [i, n] of names.entries()) expect(byName(exp, n)?.color_index).toBe(i % 6);
  });

  it("Hogar y familia quita Comida", async () => {
    const u = await setup();
    const before = await cats(u);
    await applyOk(u, HOME_EXP, BASIC_INC);
    const after = await cats(u);
    expect(byName(after, "Comida")).toBeUndefined();
    expect(byName(after, "Súper")).toBeDefined();
    expect(byName(after, "Otros")?.id).toBe(byName(before, "Otros")?.id);
    expect(after.filter((c) => c.kind === "expense")).toHaveLength(6);
  });

  it("idempotente, también con llamadas simultáneas", async () => {
    const u = await setup();
    await applyOk(u, BASIC_EXP, BASIC_INC);
    const once = await cats(u);
    await applyOk(u, BASIC_EXP, BASIC_INC);
    await Promise.all([
      applyOk(u, BASIC_EXP, BASIC_INC),
      applyOk(u, BASIC_EXP, BASIC_INC),
      applyOk(u, BASIC_EXP, BASIC_INC),
    ]);
    const again = await cats(u);
    expect(again).toHaveLength(8);
    expect(again.map((c) => c.id).sort()).toEqual(once.map((c) => c.id).sort());
  });

  it("con movimientos solo agrega", async () => {
    const u = await setup();
    const before = await cats(u);
    const comida = byName(before, "Comida")!;
    const account = await u.client.from("accounts").select("id").limit(1).single();
    const tx = await u.client.from("transactions").insert({
      account_id: account.data!.id,
      category_id: comida.id,
      amount_cents: 5000,
      kind: "expense",
    });
    expect(tx.error).toBeNull();

    await applyOk(u, HOME_EXP, BASIC_INC);
    const after = await cats(u);
    const c = byName(after, "Comida");
    expect(c?.id).toBe(comida.id);
    expect(c?.color_index).toBe(comida.color_index);
    for (const n of ["Súper", "Comida fuera", "Casa", "Hijos y escuela", "Transporte"]) {
      expect(byName(after, n)).toBeDefined();
    }
    // Nada se borra ni cambia de id.
    for (const b of before) expect(after.find((a) => a.id === b.id)).toBeDefined();
    // Los nuevos toman el primer color menos usado (colores en 0–5).
    for (const a of after) expect(a.color_index).toBeGreaterThanOrEqual(0);
    const newExpense = after.filter(
      (x) => x.kind === "expense" && !before.some((b) => b.id === x.id),
    );
    expect(newExpense).toHaveLength(5);
  });

  const referencing: Record<
    string,
    (userId: string, c: { comida: string; account: string }) => Promise<void>
  > = {
    scheduled_payments: async (userId, c) => {
      await db()`insert into public.scheduled_payments
        (user_id, kind, type, name, amount_cents, days, account_id, category_id, generated_through)
        values (${userId}, 'expense', 'subscription', 'Netflix', 15000, array[10]::smallint[],
                ${c.account}, ${c.comida}, current_date)`;
    },
    account_categories: async (userId, c) => {
      const [v] = await db()`insert into public.accounts
        (user_id, name, type, monthly_amount_cents, renewal_day)
        values (${userId}, 'Vales', 'voucher', 100000, 1) returning id`;
      await db()`insert into public.account_categories (account_id, category_id, user_id)
        values (${v!.id}, ${c.comida}, ${userId})`;
    },
    budgets: async (userId, c) => {
      await db()`insert into public.budgets (user_id, category_id, period_type, limit_cents)
        values (${userId}, ${c.comida}, 'mes', 100000)`;
    },
    habit_categories: async (userId, c) => {
      const [h] = await db()`insert into public.habits (user_id, name) values (${userId}, 'Cocinar')
        returning id`;
      await db()`insert into public.habit_categories (habit_id, category_id, user_id)
        values (${h!.id}, ${c.comida}, ${userId})`;
    },
  };

  for (const [table, link] of Object.entries(referencing)) {
    it(`con ${table} usando un rubro: no se borra nada`, async () => {
      const u = await setup();
      const before = await cats(u);
      const account = await u.client.from("accounts").select("id").limit(1).single();
      await link(u.userId, { comida: byName(before, "Comida")!.id, account: account.data!.id });

      await applyOk(u, HOME_EXP, BASIC_INC);
      const after = await cats(u);
      for (const b of before) expect(after.find((a) => a.id === b.id)).toBeDefined();
      expect(byName(after, "Súper")).toBeDefined();
    });
  }

  it.each([
    ["13 gastos", [...Array.from({ length: 12 }, (_, i) => `R${i + 1}`), "Otros"], ["Sueldo"]],
    ["sin Otros", ["Comida"], ["Sueldo"]],
    ["nombre vacío", ["Comida", "  ", "Otros"], ["Sueldo"]],
    ["repetidos con otra mayúscula", ["Comida", "comida", "Otros"], ["Sueldo"]],
    ["0 ingresos", ["Comida", "Otros"], []],
    ["nombre de 41 caracteres", ["x".repeat(41), "Otros"], ["Sueldo"]],
    ["7 ingresos", ["Comida", "Otros"], ["1", "2", "3", "4", "5", "6", "7"]],
  ])("rechaza %s con invalid_template", async (_label, expenses, incomes) => {
    const u = await setup();
    const before = await cats(u);
    const r = await apply(u, expenses, incomes);
    expect(r.error?.message).toBe("invalid_template");
    expect(r.error?.code).toBe("22023");
    expect(await cats(u)).toEqual(before);
  });

  it("ignora rubros archivados del mismo nombre", async () => {
    const u = await setup();
    const archived = await u.client
      .from("categories")
      .insert({ name: "Casa", kind: "expense", archived: true })
      .select("id")
      .single();
    await applyOk(u, BASIC_EXP, BASIC_INC);
    const after = await cats(u);
    const casa = byName(after, "Casa");
    expect(casa).toBeDefined();
    expect(casa!.id).not.toBe(archived.data!.id);
    expect(after.filter((c) => c.name === "Casa")).toHaveLength(1);
  });

  it("aislamiento: no toca a otro usuario; anon no puede ejecutarla", async () => {
    const a = await setup();
    const b = await setup();
    const bBefore = await cats(b);
    await applyOk(a, HOME_EXP, BASIC_INC);
    expect(await cats(b)).toEqual(bBefore);

    const { apiUrl, publishableKey } = inject("supabase");
    const anon = createClient<Database>(apiUrl, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const r = await anon.rpc("apply_category_template", {
      p_expenses: BASIC_EXP,
      p_incomes: BASIC_INC,
    });
    expect(r.error).not.toBeNull();
  });
});
