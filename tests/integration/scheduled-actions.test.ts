import { createClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, inject, it } from "vitest";
import { todayLocal } from "@/lib/domain/period";
import type { Database } from "@/lib/supabase/database.types";
import { createTestUser, deleteTestUsers, uniqueEmail } from "./helpers";
import { closeDb, db, generate, insertPayment, seedPaymentBase } from "./scheduled-helpers";

const ids: string[] = [];
const today = todayLocal();

function createAnonClient() {
  const { apiUrl, publishableKey } = inject("supabase");
  return createClient<Database>(apiUrl, publishableKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

async function setup() {
  const user = await createTestUser(uniqueEmail("sch-act"));
  ids.push(user.userId);
  const base = await seedPaymentBase(user.client);
  return { ...user, base };
}
type Ctx = Awaited<ReturnType<typeof setup>>;

function saveArgs(u: Ctx, over: Record<string, unknown> = {}) {
  return {
    p_id: null,
    p_name: "Netflix",
    p_kind: "expense",
    p_type: "subscription",
    p_amount_cents: 15000,
    p_days: [10],
    p_account_id: u.base.accountId,
    p_category_id: u.base.expenseCategoryId,
    p_mode: "manual",
    p_starts_on: addDays(today, 1),
    p_installments_total: null,
    p_installments_paid_before: null,
    p_total_cents: null,
    ...over,
  } as never;
}

async function save(u: Ctx, over: Record<string, unknown> = {}) {
  const r = await u.client.rpc("save_scheduled_payment", saveArgs(u, over));
  if (r.error) throw r.error;
  return r.data as string;
}

async function payRow(id: string) {
  const [row] = await db()<
    {
      status: string;
      generated_through: string;
      amount_cents: string;
      name: string;
      kind: string;
      type: string;
      mode: string;
    }[]
  >`select status, generated_through::text, amount_cents::text, name, kind, type, mode
    from public.scheduled_payments where id = ${id}`;
  return row!;
}

async function occs(paymentId: string) {
  return db()<{ id: string; due_date: string; status: string; transaction_id: string | null }[]>`
    select id, due_date::text, status, transaction_id
    from public.scheduled_occurrences where scheduled_payment_id = ${paymentId}
    order by due_date`;
}

/** Pago manual con ocurrencias ya generadas (insert directo, fechas fijas). */
async function pendingOcc(u: Ctx, over: Record<string, unknown> = {}) {
  const pid = await insertPayment(u.userId, {
    account_id: u.base.accountId,
    category_id: u.base.expenseCategoryId,
    starts_on: "2027-01-01",
    ...over,
  });
  await generate("2027-01-10", u.userId);
  const list = await occs(pid);
  return { pid, occ: list[0]! };
}

async function msiWithPending(u: Ctx, paidBefore = 0) {
  const pid = await insertPayment(u.userId, {
    account_id: u.base.accountId,
    category_id: u.base.expenseCategoryId,
    type: "installment",
    name: "Laptop",
    amount_cents: 333,
    installments_total: 3,
    installments_paid_before: paidBefore,
    total_cents: 1000,
    starts_on: "2027-01-01",
  });
  await generate("2027-03-10", u.userId);
  return { pid, list: await occs(pid) };
}

afterAll(async () => {
  await closeDb();
  await deleteTestUsers(ids);
});

describe("save_scheduled_payment", () => {
  it("alta: devuelve id y generated_through = max(starts_on - 1, hoy)", async () => {
    const u = await setup();
    const future = addDays(today, 20);
    const id = await save(u, { p_starts_on: future });
    expect((await payRow(id)).generated_through).toBe(addDays(future, -1));
    const id2 = await save(u, { p_starts_on: today });
    expect((await payRow(id2)).generated_through).toBe(today);
  });

  it("starts_on en el pasado → start_in_past", async () => {
    const u = await setup();
    const r = await u.client.rpc(
      "save_scheduled_payment",
      saveArgs(u, { p_starts_on: addDays(today, -1) }),
    );
    expect(r.error?.message).toContain("start_in_past");
  });

  it("MSI: amount_cents = total / meses (división entera)", async () => {
    const u = await setup();
    const id = await save(u, {
      p_type: "installment",
      p_total_cents: 1000,
      p_installments_total: 3,
      p_installments_paid_before: 0,
      p_amount_cents: 1,
    });
    expect((await payRow(id)).amount_cents).toBe("333");
  });

  it("edición: cambia campos editables, sube generated_through y no toca ocurrencias", async () => {
    const u = await setup();
    const { pid, occ } = await pendingOcc(u);
    const acc2 = await u.client
      .from("accounts")
      .insert({ name: "Otra", type: "debit" })
      .select("id")
      .single();
    await save(u, {
      p_id: pid,
      p_name: "Nuevo",
      p_amount_cents: 22200,
      p_days: [5, 20],
      p_mode: "auto",
      p_account_id: acc2.data!.id,
      p_starts_on: addDays(today, 1),
    });
    const p = await payRow(pid);
    expect(p).toMatchObject({ name: "Nuevo", amount_cents: "22200", mode: "auto" });
    expect(p.generated_through >= today).toBe(true);
    const [row] = await db()<{ account_id: string; days: number[] }[]>`
      select account_id, days from public.scheduled_payments where id = ${pid}`;
    expect(row).toMatchObject({ account_id: acc2.data!.id, days: [5, 20] });
    expect((await occs(pid))[0]).toMatchObject({ id: occ.id, status: "pending" });
  });

  it("edición antes de que corra el cron de hoy no pierde el cobro de hoy", async () => {
    const u = await setup();
    const pid = await insertPayment(u.userId, {
      account_id: u.base.accountId,
      category_id: u.base.expenseCategoryId,
      starts_on: addDays(today, -40),
      generated_through: addDays(today, -1),
      days: [Number(today.slice(8, 10))],
    });
    await save(u, { p_id: pid, p_name: "Renombrado", p_days: [Number(today.slice(8, 10))] });
    await generate(today, u.userId);
    expect((await occs(pid)).map((o) => o.due_date)).toContain(today);
  });

  it("edición ignora kind, type y campos MSI", async () => {
    const u = await setup();
    const id = await save(u, {
      p_type: "installment",
      p_total_cents: 1000,
      p_installments_total: 3,
      p_installments_paid_before: 1,
    });
    await save(u, {
      p_id: id,
      p_kind: "income",
      p_type: "subscription",
      p_category_id: u.base.expenseCategoryId,
      p_amount_cents: 99999,
      p_total_cents: 5000,
      p_installments_total: 10,
      p_installments_paid_before: 5,
    });
    const [row] = await db()<
      {
        kind: string;
        type: string;
        amount_cents: string;
        total_cents: string;
        installments_total: number;
        installments_paid_before: number;
      }[]
    >`select kind, type, amount_cents::text, total_cents::text, installments_total, installments_paid_before
      from public.scheduled_payments where id = ${id}`;
    expect(row).toMatchObject({
      kind: "expense",
      type: "installment",
      amount_cents: "333",
      total_cents: "1000",
      installments_total: 3,
      installments_paid_before: 1,
    });
  });

  it("otro usuario editando un pago ajeno → payment_not_found", async () => {
    const a = await setup();
    const b = await setup();
    const id = await save(a);
    const r = await b.client.rpc("save_scheduled_payment", saveArgs(b, { p_id: id }));
    expect(r.error?.message).toContain("payment_not_found");
  });

  it("cuenta de otro usuario → error de FK", async () => {
    const a = await setup();
    const b = await setup();
    const r = await b.client.rpc(
      "save_scheduled_payment",
      saveArgs(b, { p_account_id: a.base.accountId }),
    );
    expect(r.error).not.toBeNull();
    expect(r.error?.message).not.toContain("payment_not_found");
  });
});

describe("pay_scheduled_occurrence", () => {
  it("crea el movimiento web a las 09:00 locales y marca paid; segunda llamada = already_paid", async () => {
    const u = await setup();
    const { occ } = await pendingOcc(u);
    const r1 = await u.client.rpc("pay_scheduled_occurrence", { p_occurrence_id: occ.id });
    expect(r1.error).toBeNull();
    const j1 = r1.data as { status: string; transaction_id: string };
    expect(j1.status).toBe("paid");
    const [tx] = await db()<
      { source: string; amount_cents: string; hora: string; fecha: string }[]
    >`
      select source, amount_cents::text,
        ((occurred_at at time zone 'America/Mexico_City')::time)::text hora,
        ((occurred_at at time zone 'America/Mexico_City')::date)::text fecha
      from public.transactions where id = ${j1.transaction_id}`;
    expect(tx).toMatchObject({
      source: "web",
      amount_cents: "10000",
      hora: "09:00:00",
      fecha: occ.due_date,
    });
    const r2 = await u.client.rpc("pay_scheduled_occurrence", { p_occurrence_id: occ.id });
    expect(r2.data).toEqual({ status: "already_paid", transaction_id: j1.transaction_id });
  });

  it("usa el monto pedido", async () => {
    const u = await setup();
    const { occ } = await pendingOcc(u);
    const r = await u.client.rpc("pay_scheduled_occurrence", {
      p_occurrence_id: occ.id,
      p_amount_cents: 7777,
    });
    const [tx] = await db()<{ amount_cents: string }[]>`
      select amount_cents::text from public.transactions
      where id = ${(r.data as { transaction_id: string }).transaction_id}`;
    expect(tx!.amount_cents).toBe("7777");
  });

  it("dos llamadas en paralelo → un solo movimiento", async () => {
    const u = await setup();
    const { occ } = await pendingOcc(u);
    const [a, b] = await Promise.all([
      u.client.rpc("pay_scheduled_occurrence", { p_occurrence_id: occ.id }),
      u.client.rpc("pay_scheduled_occurrence", { p_occurrence_id: occ.id }),
    ]);
    expect(a.error).toBeNull();
    expect(b.error).toBeNull();
    const statuses = [
      (a.data as { status: string }).status,
      (b.data as { status: string }).status,
    ].sort();
    expect(statuses).toEqual(["already_paid", "paid"]);
    const [n] = await db()<{ n: number }[]>`
      select count(*)::int n from public.transactions where user_id = ${u.userId}`;
    expect(n!.n).toBe(1);
  });

  it("sobre skipped → occurrence_not_pending", async () => {
    const u = await setup();
    const { occ } = await pendingOcc(u);
    await u.client.rpc("skip_scheduled_occurrence", { p_occurrence_id: occ.id });
    const r = await u.client.rpc("pay_scheduled_occurrence", { p_occurrence_id: occ.id });
    expect(r.error?.message).toContain("occurrence_not_pending");
  });

  it("ocurrencia de otro usuario → occurrence_not_found", async () => {
    const a = await setup();
    const b = await setup();
    const { occ } = await pendingOcc(a);
    const r = await b.client.rpc("pay_scheduled_occurrence", { p_occurrence_id: occ.id });
    expect(r.error?.message).toContain("occurrence_not_found");
    const s = await b.client.rpc("skip_scheduled_occurrence", { p_occurrence_id: occ.id });
    expect(s.error?.message).toContain("occurrence_not_found");
  });

  it("pagar la última cuota de un MSI lo marca finished", async () => {
    const u = await setup();
    const { pid, list } = await msiWithPending(u, 0);
    expect(list).toHaveLength(3);
    for (const o of list) {
      expect(
        (await u.client.rpc("pay_scheduled_occurrence", { p_occurrence_id: o.id })).error,
      ).toBeNull();
    }
    expect((await payRow(pid)).status).toBe("finished");
  });

  it("monto 0 → error", async () => {
    const u = await setup();
    const { occ } = await pendingOcc(u);
    const r = await u.client.rpc("pay_scheduled_occurrence", {
      p_occurrence_id: occ.id,
      p_amount_cents: 0,
    });
    expect(r.error).not.toBeNull();
  });

  it("anon sin sesión → error", async () => {
    const r = await createAnonClient().rpc("pay_scheduled_occurrence", {
      p_occurrence_id: "00000000-0000-0000-0000-000000000000",
    });
    expect(r.error).not.toBeNull();
  });
});

describe("skip_scheduled_occurrence", () => {
  it("pending → skipped, repetir no falla, sobre paid → occurrence_not_pending", async () => {
    const u = await setup();
    const { occ } = await pendingOcc(u);
    expect(
      (await u.client.rpc("skip_scheduled_occurrence", { p_occurrence_id: occ.id })).error,
    ).toBeNull();
    expect(
      (await u.client.rpc("skip_scheduled_occurrence", { p_occurrence_id: occ.id })).error,
    ).toBeNull();
    const [row] = await db()<
      { status: string }[]
    >`select status from public.scheduled_occurrences where id = ${occ.id}`;
    expect(row!.status).toBe("skipped");

    const { occ: occ2 } = await pendingOcc(u);
    await u.client.rpc("pay_scheduled_occurrence", { p_occurrence_id: occ2.id });
    const r = await u.client.rpc("skip_scheduled_occurrence", { p_occurrence_id: occ2.id });
    expect(r.error?.message).toContain("occurrence_not_pending");
  });
});

describe("borrar el movimiento anotado", () => {
  it("ocurrencia paid → skipped con transaction_id null", async () => {
    const u = await setup();
    const { pid, occ } = await pendingOcc(u);
    const r = await u.client.rpc("pay_scheduled_occurrence", { p_occurrence_id: occ.id });
    const txId = (r.data as { transaction_id: string }).transaction_id;
    const del = await u.client.from("transactions").delete().eq("id", txId);
    expect(del.error).toBeNull();
    expect((await occs(pid))[0]).toMatchObject({ status: "skipped", transaction_id: null });
  });

  it("última cuota de un MSI finished → skipped y el pago vuelve a active", async () => {
    const u = await setup();
    const { pid, list } = await msiWithPending(u, 0);
    let lastTx = "";
    for (const o of list) {
      const r = await u.client.rpc("pay_scheduled_occurrence", { p_occurrence_id: o.id });
      lastTx = (r.data as { transaction_id: string }).transaction_id;
    }
    expect((await payRow(pid)).status).toBe("finished");
    expect((await u.client.from("transactions").delete().eq("id", lastTx)).error).toBeNull();
    const after = await occs(pid);
    expect(after[2]).toMatchObject({ status: "skipped", transaction_id: null });
    expect((await payRow(pid)).status).toBe("active");
  });

  it("editar el monto del movimiento no toca la ocurrencia", async () => {
    const u = await setup();
    const { pid, occ } = await pendingOcc(u);
    const r = await u.client.rpc("pay_scheduled_occurrence", { p_occurrence_id: occ.id });
    const txId = (r.data as { transaction_id: string }).transaction_id;
    expect(
      (await u.client.from("transactions").update({ amount_cents: 1234 }).eq("id", txId)).error,
    ).toBeNull();
    expect((await occs(pid))[0]).toMatchObject({ status: "paid", transaction_id: txId });
  });
});

describe("pausar y reanudar", () => {
  it("pausado no genera; reanudar fija generated_through = hoy", async () => {
    const u = await setup();
    const pid = await insertPayment(u.userId, {
      account_id: u.base.accountId,
      category_id: u.base.expenseCategoryId,
      starts_on: "2027-01-01",
    });
    expect((await u.client.rpc("pause_scheduled_payment", { p_id: pid })).error).toBeNull();
    expect((await payRow(pid)).status).toBe("paused");
    expect(await generate("2027-01-10", u.userId)).toBe(0);
    expect((await u.client.rpc("resume_scheduled_payment", { p_id: pid })).error).toBeNull();
    const p = await payRow(pid);
    expect(p).toMatchObject({ status: "active", generated_through: addDays(today, -1) });
    await generate(addDays(today, 40), u.userId);
    const dates = (await occs(pid)).map((o) => o.due_date);
    expect(dates.every((d) => d >= today)).toBe(true);
  });

  it("reanudar empieza desde hoy: genera el cobro de hoy pero no los días en pausa", async () => {
    const u = await setup();
    const pid = await insertPayment(u.userId, {
      account_id: u.base.accountId,
      category_id: u.base.expenseCategoryId,
      starts_on: addDays(today, -40),
      generated_through: addDays(today, -40),
      days: [Number(today.slice(8, 10))],
      status: "paused",
    });
    expect((await u.client.rpc("resume_scheduled_payment", { p_id: pid })).error).toBeNull();
    await generate(today, u.userId);
    expect((await occs(pid)).map((o) => o.due_date)).toEqual([today]);
  });

  it("pagar y cancelar a la vez no se bloquean entre sí (mismo orden de bloqueos)", async () => {
    const u = await setup();
    for (let i = 0; i < 5; i++) {
      const { pid, occ } = await pendingOcc(u);
      const [pay, cancel] = await Promise.all([
        u.client.rpc("pay_scheduled_occurrence", { p_occurrence_id: occ.id }),
        u.client.rpc("cancel_scheduled_payment", { p_id: pid }),
      ]);
      for (const r of [pay, cancel]) {
        expect(r.error?.message ?? "").not.toMatch(/deadlock/i);
      }
    }
  });

  it("resume sobre un pago activo → payment_not_found", async () => {
    const u = await setup();
    const id = await save(u);
    const r = await u.client.rpc("resume_scheduled_payment", { p_id: id });
    expect(r.error?.message).toContain("payment_not_found");
  });

  it("otro usuario no puede pausar un pago ajeno", async () => {
    const a = await setup();
    const b = await setup();
    const id = await save(a);
    const r = await b.client.rpc("pause_scheduled_payment", { p_id: id });
    expect(r.error?.message).toContain("payment_not_found");
    expect((await payRow(id)).status).toBe("active");
  });
});

describe("cancelar", () => {
  it("cancela, salta pending, conserva movimientos y no se puede reanudar", async () => {
    const u = await setup();
    const pid = await insertPayment(u.userId, {
      account_id: u.base.accountId,
      category_id: u.base.expenseCategoryId,
      starts_on: "2027-01-01",
      days: [5, 10],
    });
    await generate("2027-01-10", u.userId);
    const [first, second] = await occs(pid);
    const paid = await u.client.rpc("pay_scheduled_occurrence", { p_occurrence_id: first!.id });
    const txId = (paid.data as { transaction_id: string }).transaction_id;
    expect((await u.client.rpc("cancel_scheduled_payment", { p_id: pid })).error).toBeNull();
    expect((await payRow(pid)).status).toBe("cancelled");
    const after = await occs(pid);
    expect(after.find((o) => o.id === first!.id)!.status).toBe("paid");
    expect(after.find((o) => o.id === second!.id)!.status).toBe("skipped");
    const [tx] = await db()<
      { n: number }[]
    >`select count(*)::int n from public.transactions where id = ${txId}`;
    expect(tx!.n).toBe(1);
    const r = await u.client.rpc("resume_scheduled_payment", { p_id: pid });
    expect(r.error?.message).toContain("payment_not_found");
  });
});

describe("delete_scheduled_payment", () => {
  it("sin ocurrencias paid se borra (con sus ocurrencias, también pending/skipped)", async () => {
    const u = await setup();
    const { pid, occ } = await pendingOcc(u);
    await u.client.rpc("skip_scheduled_occurrence", { p_occurrence_id: occ.id });
    expect((await u.client.rpc("delete_scheduled_payment", { p_id: pid })).error).toBeNull();
    const [n] = await db()<{ n: number }[]>`
      select (select count(*) from public.scheduled_payments where id = ${pid})::int
           + (select count(*) from public.scheduled_occurrences where scheduled_payment_id = ${pid})::int as n`;
    expect(n!.n).toBe(0);
  });

  it("con alguna paid → payment_has_paid; pago y movimiento siguen", async () => {
    const u = await setup();
    const { pid, occ } = await pendingOcc(u);
    const r = await u.client.rpc("pay_scheduled_occurrence", { p_occurrence_id: occ.id });
    const txId = (r.data as { transaction_id: string }).transaction_id;
    const del = await u.client.rpc("delete_scheduled_payment", { p_id: pid });
    expect(del.error?.message).toContain("payment_has_paid");
    expect((await payRow(pid)).status).toBe("active");
    const [tx] = await db()<
      { n: number }[]
    >`select count(*)::int n from public.transactions where id = ${txId}`;
    expect(tx!.n).toBe(1);
  });

  it("otro usuario → payment_not_found", async () => {
    const a = await setup();
    const b = await setup();
    const id = await save(a);
    const r = await b.client.rpc("delete_scheduled_payment", { p_id: id });
    expect(r.error?.message).toContain("payment_not_found");
  });

  it("anon sin sesión no puede llamar delete", async () => {
    const r = await createAnonClient().rpc("delete_scheduled_payment", {
      p_id: "00000000-0000-0000-0000-000000000000",
    });
    expect(r.error).not.toBeNull();
  });
});
