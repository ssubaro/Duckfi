import { readFileSync } from "node:fs";
import { resolve } from "node:path";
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
  /** Solo vales; por defecto 1,500 al mes (null = omitido). */
  monthly?: number | null;
  /** Solo vales; por defecto día 1 (null = omitido). */
  day?: number | null;
};

async function saveAccount(client: Client, args: SaveArgs) {
  return client.rpc("save_account", {
    p_id: args.id ?? NEW,
    p_name: args.name ?? "Vales",
    p_type: args.type,
    p_initial_balance_cents: args.initial ?? 0,
    p_category_ids: args.categoryIds ?? [],
    // Los tipos generados piden number; el RPC acepta null (se prueba que lo rechace).
    p_monthly_amount_cents: (args.monthly === undefined ? 150000 : args.monthly) as number,
    p_renewal_day: (args.day === undefined ? 1 : args.day) as number,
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

describe("Vales: cuentas, rubros permitidos, trigger y monto mensual", () => {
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

  describe("monto mensual y día de renovación", () => {
    async function accountRow(id: string) {
      const { data, error } = await userA.client
        .from("accounts")
        .select("initial_balance_cents, monthly_amount_cents, renewal_day")
        .eq("id", id)
        .single();
      if (error) throw error;
      return data;
    }

    it("voucher guarda monto y día, y deja el saldo inicial en 0", async () => {
      const id = await mustSave(userA.client, {
        name: "Mensual",
        type: "voucher",
        initial: 9999,
        categoryIds: [comida],
        monthly: 200000,
        day: 28,
      });
      expect(await accountRow(id)).toEqual({
        initial_balance_cents: 0,
        monthly_amount_cents: 200000,
        renewal_day: 28,
      });
    });

    it("acepta el día 31", async () => {
      const id = await mustSave(userA.client, {
        name: "Fin de mes",
        type: "voucher",
        categoryIds: [comida],
        monthly: 200000,
        day: 31,
      });
      expect((await accountRow(id)).renewal_day).toBe(31);
    });

    it.each([
      ["sin monto", { monthly: null }],
      ["monto 0", { monthly: 0 }],
      ["monto negativo", { monthly: -5 }],
      ["sin día", { day: null }],
      ["día 0", { day: 0 }],
      ["día 32", { day: 32 }],
    ])("voucher %s → 22023", async (_name, extra) => {
      const { error } = await saveAccount(userA.client, {
        type: "voucher",
        categoryIds: [comida],
        ...extra,
      });
      expect(error?.code).toBe("22023");
    });

    it("convertir a debit deja monto y día en null", async () => {
      const id = await mustSave(userA.client, {
        name: "A debit",
        type: "voucher",
        categoryIds: [comida],
      });
      await mustSave(userA.client, { id, name: "A debit", type: "debit", initial: 300 });
      expect(await accountRow(id)).toEqual({
        initial_balance_cents: 300,
        monthly_amount_cents: null,
        renewal_day: null,
      });
    });

    it("un tipo no voucher ignora el monto y el día recibidos", async () => {
      const id = await mustSave(userA.client, {
        name: "Débito con monto",
        type: "debit",
        monthly: 5000,
        day: 5,
      });
      expect(await accountRow(id)).toMatchObject({
        monthly_amount_cents: null,
        renewal_day: null,
      });
    });

    it("el constraint rechaza voucher con renewal_day null", async () => {
      const sql = postgres(inject("supabase").dbUrl, { max: 1 });
      try {
        await expect(
          sql`insert into public.accounts (user_id, name, type, monthly_amount_cents, renewal_day)
              values (${userA.userId}, 'Directa', 'voucher', 1000, null)`,
        ).rejects.toMatchObject({ code: "23514" });
      } finally {
        await sql.end();
      }
    });

    it("la función voucher_balance_cents ya no existe", async () => {
      const { error } = await userA.client.rpc("voucher_balance_cents" as never);
      expect(error).not.toBeNull();
    });
  });

  describe("backfill de la migración", () => {
    // Se ejecuta el SQL real de la migración (entre las marcas backfill:start/end) sobre filas
    // preparadas, dentro de una transacción que se revierte. El constraint se quita en esa
    // transacción para poder preparar cuentas voucher "anteriores" (con monto en null).
    const migration = readFileSync(
      resolve(process.cwd(), "supabase/migrations/20261206090000_vales_mensual.sql"),
      "utf8",
    );
    const backfillSql = migration.split("-- backfill:start")[1]!.split("-- backfill:end")[0]!;

    it("saldo inicial > 0 → monto; sin saldo → último ingreso; sin nada → 0; día 1; saldo 0", async () => {
      const sql = postgres(inject("supabase").dbUrl, { max: 1 });
      const user = await createTestUser(uniqueEmail("vales-backfill"));
      createdUserIds.push(user.userId);
      const cat = await createCategory(user.client, "Comida");
      const inc = await createCategory(user.client, "Sueldo", "income");
      const ids = {
        conSaldo: "b0000000-0000-4000-8000-000000000001",
        conIngreso: "b0000000-0000-4000-8000-000000000002",
        vacia: "b0000000-0000-4000-8000-000000000003",
        debito: "b0000000-0000-4000-8000-000000000004",
      };
      try {
        await sql.begin(async (tx) => {
          await tx`alter table public.accounts drop constraint accounts_voucher_monthly_check`;
          await tx`insert into public.accounts (id, user_id, name, type, initial_balance_cents) values
            (${ids.conSaldo}, ${user.userId}, 'Con saldo', 'voucher', 150000),
            (${ids.conIngreso}, ${user.userId}, 'Con ingreso', 'voucher', 0),
            (${ids.vacia}, ${user.userId}, 'Vacía', 'voucher', 0),
            (${ids.debito}, ${user.userId}, 'Débito', 'debit', 777)`;
          await tx`insert into public.account_categories (account_id, category_id, user_id)
            values (${ids.conIngreso}, ${cat}, ${user.userId})`;
          await tx`insert into public.transactions
            (user_id, account_id, category_id, amount_cents, kind, occurred_at) values
            (${user.userId}, ${ids.conIngreso}, ${inc}, 50000, 'income', now() - interval '2 days'),
            (${user.userId}, ${ids.conIngreso}, ${inc}, 80000, 'income', now() - interval '1 day'),
            (${user.userId}, ${ids.conIngreso}, ${cat}, 99999, 'expense', now())`;
          await tx.unsafe(backfillSql);
          const rows = await tx<
            { name: string; initial: string; monthly: string | null; day: number | null }[]
          >`select name, initial_balance_cents::text as initial,
                    monthly_amount_cents::text as monthly, renewal_day as day
             from public.accounts where user_id = ${user.userId} order by name`;
          expect(rows).toEqual([
            { name: "Con ingreso", initial: "0", monthly: "80000", day: 1 },
            { name: "Con saldo", initial: "0", monthly: "150000", day: 1 },
            { name: "Débito", initial: "777", monthly: null, day: null },
            { name: "Vacía", initial: "0", monthly: "0", day: 1 },
          ]);
          throw new Error("rollback");
        });
      } catch (e) {
        if ((e as Error).message !== "rollback") throw e;
      } finally {
        await sql.end();
      }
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
            anon_names: boolean;
          }[]
        >`
          select
            has_table_privilege('anon', 'public.account_categories', 'select') as anon_t,
            has_table_privilege('authenticated', 'public.account_categories', 'insert') as auth_t,
            has_function_privilege('anon', 'public.save_account(uuid, text, text, bigint, uuid[], bigint, smallint)', 'execute') as anon_save,
            has_function_privilege('authenticated', 'public.save_account(uuid, text, text, bigint, uuid[], bigint, smallint)', 'execute') as auth_save,
            has_function_privilege('anon', 'public.voucher_allowed_names(uuid)', 'execute') as anon_names`;
        expect(row).toEqual({
          anon_t: false,
          auth_t: true,
          anon_save: false,
          auth_save: true,
          anon_names: false,
        });
      } finally {
        await sql.end();
      }
    });
  });
});
