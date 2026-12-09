import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import { createTestUser, deleteTestUsers, uniqueEmail } from "./helpers";
import { closeDb, db, insertPayment, seedPaymentBase } from "./scheduled-helpers";

type Client = Awaited<ReturnType<typeof createTestUser>>["client"];

describe("pagos programados: esquema, RLS y cron", () => {
  const ids: string[] = [];
  let a: { client: Client; userId: string };
  let b: { client: Client; userId: string };
  let baseA: Awaited<ReturnType<typeof seedPaymentBase>>;
  let baseB: Awaited<ReturnType<typeof seedPaymentBase>>;

  beforeAll(async () => {
    a = await createTestUser(uniqueEmail("sch-a"));
    b = await createTestUser(uniqueEmail("sch-b"));
    ids.push(a.userId, b.userId);
    baseA = await seedPaymentBase(a.client);
    baseB = await seedPaymentBase(b.client);
  });

  afterAll(async () => {
    await closeDb();
    await deleteTestUsers(ids);
  });

  const base = () => ({ account_id: baseA.accountId, category_id: baseA.expenseCategoryId });

  it("A no ve pagos ni ocurrencias de B", async () => {
    const paymentId = await insertPayment(b.userId, {
      account_id: baseB.accountId,
      category_id: baseB.expenseCategoryId,
    });
    await db()`insert into public.scheduled_occurrences
      (user_id, scheduled_payment_id, due_date, amount_cents)
      values (${b.userId}, ${paymentId}, '2027-01-10', 10000)`;
    const payments = await a.client.from("scheduled_payments").select("id");
    const occurrences = await a.client.from("scheduled_occurrences").select("id");
    expect(payments.error).toBeNull();
    expect(payments.data).toEqual([]);
    expect(occurrences.error).toBeNull();
    expect(occurrences.data).toEqual([]);
    const own = await b.client.from("scheduled_payments").select("id");
    expect(own.data).toHaveLength(1);
  });

  it("la app no inserta ni actualiza directo", async () => {
    const paymentId = await insertPayment(a.userId, base());
    const ins = await a.client.from("scheduled_payments").insert({
      account_id: baseA.accountId,
      category_id: baseA.expenseCategoryId,
      kind: "expense",
      type: "subscription",
      name: "X",
      amount_cents: 100,
      days: [1],
      mode: "manual",
      generated_through: "2027-01-01",
    });
    expect(ins.error).not.toBeNull();
    const upd = await a.client
      .from("scheduled_payments")
      .update({ name: "hack" })
      .eq("id", paymentId)
      .select("id");
    expect(upd.error).not.toBeNull();
    const insOcc = await a.client.from("scheduled_occurrences").insert({
      scheduled_payment_id: paymentId,
      due_date: "2027-01-10",
      amount_cents: 1,
    });
    expect(insOcc.error).not.toBeNull();
  });

  const bad: [string, () => object][] = [
    ["days vacío", () => ({ days: [] })],
    ["tres días", () => ({ days: [1, 2, 3] })],
    ["día 0", () => ({ days: [0] })],
    ["día 32", () => ({ days: [32] })],
    ["días desordenados", () => ({ days: [20, 10] })],
    ["monto 0", () => ({ amount_cents: 0 })],
    ["salary con kind expense", () => ({ type: "salary", kind: "expense" })],
    ["installment sin installments_total", () => ({ type: "installment", total_cents: 1000 })],
    [
      "installment con dos días",
      () => ({
        type: "installment",
        days: [5, 20],
        installments_total: 3,
        installments_paid_before: 0,
        total_cents: 3000,
      }),
    ],
    [
      "installment con paid_before >= total",
      () => ({
        type: "installment",
        installments_total: 3,
        installments_paid_before: 3,
        total_cents: 3000,
      }),
    ],
    ["subscription con installments_total", () => ({ installments_total: 3 })],
  ];

  it.each(bad)("checks de scheduled_payments: %s", async (_name, make) => {
    await expect(insertPayment(a.userId, { ...base(), ...make() })).rejects.toMatchObject({
      code: "23514",
    });
  });

  it("FK compuesta: no liga cuenta de otro usuario", async () => {
    await expect(
      insertPayment(a.userId, {
        account_id: baseB.accountId,
        category_id: baseA.expenseCategoryId,
      }),
    ).rejects.toMatchObject({ code: "23503" });
  });

  it("el rubro debe ser del mismo tipo", async () => {
    await expect(
      insertPayment(a.userId, { account_id: baseA.accountId, category_id: baseA.incomeCategoryId }),
    ).rejects.toMatchObject({ code: "23514" });
  });

  it("cuenta Vales solo con sus rubros permitidos", async () => {
    const voucher = await a.client
      .from("accounts")
      .insert({ name: "Vales", type: "voucher", monthly_amount_cents: 100000, renewal_day: 1 })
      .select("id")
      .single();
    if (voucher.error) throw voucher.error;
    await expect(
      insertPayment(a.userId, {
        account_id: voucher.data.id,
        category_id: baseA.expenseCategoryId,
      }),
    ).rejects.toThrow(/^Vales solo para:/);
  });

  it("transactions.source acepta scheduled y rechaza otros", async () => {
    const row = (source: string) => db()`
      insert into public.transactions
        (user_id, account_id, category_id, amount_cents, kind, source)
      values (${a.userId}, ${baseA.accountId}, ${baseA.expenseCategoryId}, 100, 'expense', ${source})`;
    await expect(row("scheduled")).resolves.toBeDefined();
    await expect(row("otro")).rejects.toMatchObject({ code: "23514" });
  });

  it("hay un trabajo de cron diario a las 12:00 UTC", async () => {
    const rows = await db()<{ schedule: string }[]>`
      select schedule from cron.job where jobname = 'duckfi-generate-scheduled'`;
    expect(rows.map((r) => r.schedule)).toEqual(["0 12 * * *"]);
  });

  it("generate_scheduled_occurrences no se ejecuta desde la app", async () => {
    const { apiUrl, publishableKey } = inject("supabase");
    const anon = createClient<Database>(apiUrl, publishableKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
    const asUser = await a.client.rpc("generate_scheduled_occurrences", { p_today: "2026-12-09" });
    const asAnon = await anon.rpc("generate_scheduled_occurrences", { p_today: "2026-12-09" });
    expect(asUser.error).not.toBeNull();
    expect(asAnon.error).not.toBeNull();
  });
});
