import type { SupabaseClient } from "@supabase/supabase-js";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import { createTestUser, deleteTestUsers, uniqueEmail } from "./helpers";

type Client = SupabaseClient<Database>;
type TestUser = { client: Client; userId: string };

/** `p_id` acepta null en SQL, pero los tipos generados lo piden como string. */
const NEW = null as unknown as string;

async function createCategory(
  client: Client,
  name: string,
  kind: "income" | "expense" = "expense",
) {
  const { data, error } = await client
    .from("categories")
    .insert({ name, kind, color_index: 0 })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

type SaveArgs = {
  id?: string;
  name?: string;
  type: string;
  initial?: number;
  categoryIds?: string[];
};

async function saveAccount(client: Client, args: SaveArgs) {
  return client.rpc("save_account", {
    p_id: args.id ?? NEW,
    p_name: args.name ?? "Vales",
    p_type: args.type,
    p_initial_balance_cents: args.initial ?? 0,
    p_category_ids: args.categoryIds ?? [],
  });
}

async function mustSave(client: Client, args: SaveArgs): Promise<string> {
  const { data, error } = await saveAccount(client, args);
  if (error) throw error;
  return data as string;
}

async function addTx(
  client: Client,
  accountId: string,
  categoryId: string,
  kind: "income" | "expense",
  amountCents = 1000,
) {
  return client
    .from("transactions")
    .insert({ account_id: accountId, category_id: categoryId, kind, amount_cents: amountCents })
    .select("id")
    .single();
}

async function links(client: Client, accountId: string) {
  const { data, error } = await client
    .from("account_categories")
    .select("category_id")
    .eq("account_id", accountId);
  if (error) throw error;
  return data.map((r) => r.category_id).sort();
}

describe("Vales: cuentas, rubros permitidos, trigger y saldo", () => {
  const createdUserIds: string[] = [];
  let userA: TestUser;
  let userB: TestUser;
  let comida: string;
  let transporte: string;
  let sueldo: string;
  let valesDespensa: string;
  let comidaB: string;

  beforeAll(async () => {
    userA = await createTestUser(uniqueEmail("vales-a"));
    createdUserIds.push(userA.userId);
    userB = await createTestUser(uniqueEmail("vales-b"));
    createdUserIds.push(userB.userId);
    comida = await createCategory(userA.client, "Comida");
    transporte = await createCategory(userA.client, "Transporte");
    sueldo = await createCategory(userA.client, "Sueldo", "income");
    valesDespensa = await createCategory(userA.client, "Vales de despensa", "income");
    comidaB = await createCategory(userB.client, "Comida");
  });

  afterAll(async () => {
    await deleteTestUsers(createdUserIds);
  });

  describe("save_account", () => {
    it("voucher con [Comida, Súper] crea la cuenta y 2 vínculos", async () => {
      const superId = await createCategory(userA.client, "Súper");
      const id = await mustSave(userA.client, {
        type: "voucher",
        categoryIds: [comida, superId],
      });
      expect(await links(userA.client, id)).toEqual([comida, superId].sort());
      const { data } = await userA.client.from("accounts").select("type").eq("id", id).single();
      expect(data?.type).toBe("voucher");
    });

    it("voucher con [] → 22023", async () => {
      const { error } = await saveAccount(userA.client, { type: "voucher", categoryIds: [] });
      expect(error?.code).toBe("22023");
    });

    it("voucher con un rubro de ingreso → 22023", async () => {
      const { error } = await saveAccount(userA.client, {
        type: "voucher",
        categoryIds: [comida, sueldo],
      });
      expect(error?.code).toBe("22023");
    });

    it("voucher con un rubro de otro usuario → 22023", async () => {
      const { error } = await saveAccount(userA.client, {
        type: "voucher",
        categoryIds: [comidaB],
      });
      expect(error?.code).toBe("22023");
    });

    it("p_id de otro usuario → null y nada cambia", async () => {
      const idB = await mustSave(userB.client, { name: "Débito B", type: "debit", initial: 500 });
      const { data, error } = await saveAccount(userA.client, {
        id: idB,
        name: "Hackeada",
        type: "voucher",
        categoryIds: [comida],
      });
      expect(error).toBeNull();
      expect(data).toBeNull();
      const { data: row } = await userB.client
        .from("accounts")
        .select("name, type, initial_balance_cents")
        .eq("id", idB)
        .single();
      expect(row).toEqual({ name: "Débito B", type: "debit", initial_balance_cents: 500 });
      expect(await links(userB.client, idB)).toEqual([]);
    });

    it("de voucher a debit borra los vínculos y conserva los movimientos", async () => {
      const id = await mustSave(userA.client, {
        name: "Cambiante",
        type: "voucher",
        categoryIds: [comida],
      });
      const { error: txError } = await addTx(userA.client, id, comida, "expense");
      expect(txError).toBeNull();

      await mustSave(userA.client, {
        id,
        name: "Cambiante",
        type: "debit",
        categoryIds: [comida],
      });
      expect(await links(userA.client, id)).toEqual([]);
      const { data } = await userA.client.from("transactions").select("id").eq("account_id", id);
      expect(data).toHaveLength(1);
    });

    it("editar un voucher reemplaza sus rubros", async () => {
      const id = await mustSave(userA.client, {
        name: "Reemplazo",
        type: "voucher",
        categoryIds: [comida],
      });
      await mustSave(userA.client, {
        id,
        name: "Reemplazo",
        type: "voucher",
        categoryIds: [transporte],
      });
      expect(await links(userA.client, id)).toEqual([transporte]);
    });
  });

  describe("trigger check_voucher_category", () => {
    let valesId: string;

    beforeAll(async () => {
      const salidas = await createCategory(userA.client, "Salidas");
      const superId = await createCategory(userA.client, "Súper");
      // Orden de inserción distinto al alfabético a propósito.
      valesId = await mustSave(userA.client, {
        name: "Vales trigger",
        type: "voucher",
        categoryIds: [superId, comida, salidas],
      });
    });

    it("gasto de un rubro no permitido → 23514 con el mensaje exacto", async () => {
      const { error } = await addTx(userA.client, valesId, transporte, "expense");
      expect(error?.code).toBe("23514");
      expect(error?.message).toBe("Vales solo para: Comida, Salidas, Súper.");
    });

    it("gasto de un rubro permitido → OK", async () => {
      const { error } = await addTx(userA.client, valesId, comida, "expense");
      expect(error).toBeNull();
    });

    it("ingreso con un rubro de ingreso → OK", async () => {
      const { error } = await addTx(userA.client, valesId, valesDespensa, "income");
      expect(error).toBeNull();
    });

    it("mover un gasto Transporte de Débito a Vales → 23514", async () => {
      const debitId = await mustSave(userA.client, { name: "Débito mov", type: "debit" });
      const { data: tx, error } = await addTx(userA.client, debitId, transporte, "expense");
      expect(error).toBeNull();
      const { error: updError } = await userA.client
        .from("transactions")
        .update({ account_id: valesId })
        .eq("id", tx!.id);
      expect(updError?.code).toBe("23514");
    });

    it("cambiar el rubro de un gasto en Vales a uno no permitido → 23514", async () => {
      const { data: tx } = await addTx(userA.client, valesId, comida, "expense");
      const { error } = await userA.client
        .from("transactions")
        .update({ category_id: transporte })
        .eq("id", tx!.id);
      expect(error?.code).toBe("23514");
    });
  });

  describe("trigger: gastos que quedaron fuera de rubro y rubros archivados", () => {
    it("un gasto fuera de rubro solo cambia nota/monto; cambiar su rubro a otro no permitido sigue rechazado", async () => {
      const extra = await createCategory(userA.client, "Extra fuera");
      const id = await mustSave(userA.client, {
        name: "Vales fuera",
        type: "voucher",
        categoryIds: [comida, extra],
      });
      const { data: tx, error } = await addTx(userA.client, id, extra, "expense");
      expect(error).toBeNull();
      // Se desmarca el rubro: el gasto existente queda fuera de rubro.
      await mustSave(userA.client, {
        id,
        name: "Vales fuera",
        type: "voucher",
        categoryIds: [comida],
      });

      const { error: editError } = await userA.client
        .from("transactions")
        // Como la app: el UPDATE reenvía cuenta, rubro y tipo sin cambios.
        .update({
          note: "editado",
          amount_cents: 2500,
          account_id: id,
          category_id: extra,
          kind: "expense",
        })
        .eq("id", tx!.id);
      expect(editError).toBeNull();

      const { error: moveError } = await userA.client
        .from("transactions")
        .update({ category_id: transporte })
        .eq("id", tx!.id);
      expect(moveError?.code).toBe("23514");
    });

    it("un rubro archivado no aparece en el mensaje ni se permite en gastos nuevos", async () => {
      const viejo = await createCategory(userA.client, "Archivado vales");
      const id = await mustSave(userA.client, {
        name: "Vales archivado",
        type: "voucher",
        categoryIds: [comida, viejo],
      });
      const { error: archError } = await userA.client
        .from("categories")
        .update({ archived: true })
        .eq("id", viejo);
      expect(archError).toBeNull();

      const { error } = await addTx(userA.client, id, viejo, "expense");
      expect(error?.code).toBe("23514");
      expect(error?.message).toBe("Vales solo para: Comida.");
    });
  });

  describe("voucher_balance_cents", () => {
    it("inicial + ingresos − gastos; ignora archivadas y otras cuentas", async () => {
      const user = await createTestUser(uniqueEmail("vales-bal"));
      createdUserIds.push(user.userId);
      const c = user.client;
      const food = await createCategory(c, "Comida");
      const pay = await createCategory(c, "Sueldo", "income");
      const vales = await mustSave(c, { type: "voucher", initial: 10000, categoryIds: [food] });
      const old = await mustSave(c, {
        name: "Vieja",
        type: "voucher",
        initial: 99900,
        categoryIds: [food],
      });
      const debit = await mustSave(c, { name: "Débito", type: "debit", initial: 777 });

      expect((await addTx(c, vales, pay, "income", 20000)).error).toBeNull();
      expect((await addTx(c, vales, food, "expense", 4500)).error).toBeNull();
      expect((await addTx(c, old, food, "expense", 100)).error).toBeNull();
      expect((await addTx(c, debit, food, "expense", 300)).error).toBeNull();
      const { error: archError } = await c
        .from("accounts")
        .update({ archived: true })
        .eq("id", old);
      expect(archError).toBeNull();

      const { data, error } = await c.rpc("voucher_balance_cents");
      expect(error).toBeNull();
      expect(Number(data)).toBe(10000 + 20000 - 4500);
    });

    it("sin cuentas de vales → 0", async () => {
      const { data, error } = await userB.client.rpc("voucher_balance_cents");
      expect(error).toBeNull();
      expect(Number(data)).toBe(0);
    });
  });

  describe("RLS y privilegios", () => {
    it("otro usuario no ve ni inserta account_categories ajenos", async () => {
      const id = await mustSave(userA.client, {
        name: "Privada",
        type: "voucher",
        categoryIds: [comida],
      });
      const { data } = await userB.client.from("account_categories").select("*");
      expect(data).toEqual([]);
      const { error } = await userB.client
        .from("account_categories")
        .insert({ account_id: id, category_id: comidaB });
      expect(error).not.toBeNull();
      const { error: crossError } = await userA.client
        .from("account_categories")
        .insert({ account_id: id, category_id: comidaB });
      expect(crossError?.code).toBe("23503");
    });

    it("anon no tiene acceso a la tabla ni a las funciones; authenticated sí", async () => {
      const sql = postgres(inject("supabase").dbUrl, { max: 1 });
      try {
        const [row] = await sql<
          {
            anon_t: boolean;
            auth_t: boolean;
            anon_save: boolean;
            auth_save: boolean;
            anon_bal: boolean;
            auth_bal: boolean;
            anon_names: boolean;
          }[]
        >`
          select
            has_table_privilege('anon', 'public.account_categories', 'select') as anon_t,
            has_table_privilege('authenticated', 'public.account_categories', 'insert') as auth_t,
            has_function_privilege('anon', 'public.save_account(uuid, text, text, bigint, uuid[])', 'execute') as anon_save,
            has_function_privilege('authenticated', 'public.save_account(uuid, text, text, bigint, uuid[])', 'execute') as auth_save,
            has_function_privilege('anon', 'public.voucher_balance_cents()', 'execute') as anon_bal,
            has_function_privilege('authenticated', 'public.voucher_balance_cents()', 'execute') as auth_bal,
            has_function_privilege('anon', 'public.voucher_allowed_names(uuid)', 'execute') as anon_names`;
        expect(row).toEqual({
          anon_t: false,
          auth_t: true,
          anon_save: false,
          auth_save: true,
          anon_bal: false,
          auth_bal: true,
          anon_names: false,
        });
      } finally {
        await sql.end();
      }
    });
  });
});
