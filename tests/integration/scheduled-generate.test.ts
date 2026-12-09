import { afterAll, describe, expect, it } from "vitest";
import { createTestUser, deleteTestUsers, uniqueEmail } from "./helpers";
import { closeDb, db, generate, insertPayment, seedPaymentBase } from "./scheduled-helpers";

const ids: string[] = [];

async function setup() {
  const user = await createTestUser(uniqueEmail("sch-gen"));
  ids.push(user.userId);
  const base = await seedPaymentBase(user.client);
  return {
    ...user,
    base,
    exp: { account_id: base.accountId, category_id: base.expenseCategoryId },
    inc: { account_id: base.accountId, category_id: base.incomeCategoryId },
  };
}

async function occurrences(paymentId: string) {
  return db()<
    { due_date: string; amount_cents: string; status: string; transaction_id: string | null }[]
  >`select due_date::text, amount_cents::text, status, transaction_id
    from public.scheduled_occurrences where scheduled_payment_id = ${paymentId}
    order by due_date`;
}

async function paymentRow(id: string) {
  const [row] = await db()<{ status: string; generated_through: string }[]>`
    select status, generated_through::text from public.scheduled_payments where id = ${id}`;
  return row!;
}

afterAll(async () => {
  await closeDb();
  await deleteTestUsers(ids);
});

describe("generate_scheduled_occurrences", () => {
  it("auto: crea movimiento scheduled a las 09:00 locales y marca paid", async () => {
    const u = await setup();
    const id = await insertPayment(u.userId, { ...u.exp, mode: "auto", name: "Spotify" });
    expect(await generate("2027-01-10", u.userId)).toBe(1);
    const [occ] = await occurrences(id);
    expect(occ).toMatchObject({ due_date: "2027-01-10", status: "paid" });
    const [tx] = await db()<
      { source: string; note: string; kind: string; hora: string; amount_cents: string }[]
    >`select source, note, kind, amount_cents::text,
        ((occurred_at at time zone 'America/Mexico_City')::time)::text as hora
      from public.transactions where id = ${occ!.transaction_id}`;
    expect(tx).toMatchObject({
      source: "scheduled",
      note: "Spotify",
      kind: "expense",
      hora: "09:00:00",
      amount_cents: "10000",
    });
  });

  it("manual: deja pending y no crea movimiento", async () => {
    const u = await setup();
    const id = await insertPayment(u.userId, u.exp);
    await generate("2027-01-10", u.userId);
    const [occ] = await occurrences(id);
    expect(occ).toMatchObject({ status: "pending", transaction_id: null });
    const [txCount] = await db()<{ n: number }[]>`
      select count(*)::int n from public.transactions where user_id = ${u.userId}`;
    expect(txCount!.n).toBe(0);
  });

  it("ingreso automático crea movimiento de ingreso", async () => {
    const u = await setup();
    const id = await insertPayment(u.userId, {
      ...u.inc,
      kind: "income",
      type: "salary",
      mode: "auto",
      name: "Sueldo",
      amount_cents: 1200000,
    });
    await generate("2027-01-10", u.userId);
    const [occ] = await occurrences(id);
    const [tx] = await db()<{ kind: string }[]>`
      select kind from public.transactions where id = ${occ!.transaction_id}`;
    expect(tx?.kind).toBe("income");
  });

  it("idempotente: dos corridas el mismo día no duplican", async () => {
    const u = await setup();
    const id = await insertPayment(u.userId, { ...u.exp, mode: "auto" });
    expect(await generate("2027-01-10", u.userId)).toBe(1);
    expect(await generate("2027-01-10", u.userId)).toBe(0);
    expect(await occurrences(id)).toHaveLength(1);
    const [txCount] = await db()<{ n: number }[]>`
      select count(*)::int n from public.transactions where user_id = ${u.userId}`;
    expect(txCount!.n).toBe(1);
  });

  it("recupera días perdidos", async () => {
    const u = await setup();
    const id = await insertPayment(u.userId, {
      ...u.exp,
      days: [15, 31],
      starts_on: "2027-01-01",
      generated_through: "2027-01-01",
    });
    await generate("2027-03-02", u.userId);
    expect((await occurrences(id)).map((o) => o.due_date)).toEqual([
      "2027-01-15",
      "2027-01-31",
      "2027-02-15",
      "2027-02-28",
    ]);
    expect((await paymentRow(id)).generated_through).toBe("2027-03-02");
  });

  it("p_today anterior al cursor no hace nada", async () => {
    const u = await setup();
    const id = await insertPayment(u.userId, { ...u.exp, generated_through: "2027-03-02" });
    expect(await generate("2027-02-01", u.userId)).toBe(0);
    expect(await occurrences(id)).toEqual([]);
    expect((await paymentRow(id)).generated_through).toBe("2027-03-02");
  });

  it("pausado, cancelado y terminado no generan", async () => {
    const u = await setup();
    for (const status of ["paused", "cancelled", "finished"] as const) {
      await insertPayment(u.userId, { ...u.exp, status, name: status });
    }
    expect(await generate("2027-01-31", u.userId)).toBe(0);
  });

  it("respeta starts_on futuro", async () => {
    const u = await setup();
    const id = await insertPayment(u.userId, { ...u.exp, starts_on: "2027-03-10" });
    expect(await generate("2027-03-05", u.userId)).toBe(0);
    expect(await generate("2027-03-10", u.userId)).toBe(1);
    expect((await occurrences(id)).map((o) => o.due_date)).toEqual(["2027-03-10"]);
  });

  it("MSI termina", async () => {
    const u = await setup();
    const id = await insertPayment(u.userId, {
      ...u.exp,
      type: "installment",
      mode: "auto",
      days: [5],
      installments_total: 3,
      installments_paid_before: 1,
      total_cents: 1000,
      amount_cents: 333,
    });
    await generate("2027-02-28", u.userId);
    expect((await occurrences(id)).map((o) => o.amount_cents)).toEqual(["333", "334"]);
    expect((await paymentRow(id)).status).toBe("finished");
    expect(await generate("2027-03-31", u.userId)).toBe(0);
    expect(await occurrences(id)).toHaveLength(2);
  });

  it("MSI manual no pasa del plazo", async () => {
    const u = await setup();
    const id = await insertPayment(u.userId, {
      ...u.exp,
      type: "installment",
      days: [5],
      installments_total: 3,
      installments_paid_before: 0,
      total_cents: 3000,
      amount_cents: 1000,
    });
    await generate("2027-03-31", u.userId);
    expect(await occurrences(id)).toHaveLength(3);
    expect(await generate("2027-04-30", u.userId)).toBe(0);
    await db()`update public.scheduled_occurrences set status = 'skipped'
      where scheduled_payment_id = ${id} and due_date = '2027-02-05'`;
    expect(await generate("2027-05-31", u.userId)).toBe(1);
    expect(await occurrences(id)).toHaveLength(4);
  });

  it("cobro automático que falla queda pending y la corrida sigue", async () => {
    const u = await setup();
    const other = await setup();
    // Cuenta Vales con un rubro permitido; luego se quita de account_categories.
    const voucher = await u.client
      .from("accounts")
      .insert({ name: "Vales", type: "voucher", monthly_amount_cents: 100000, renewal_day: 1 })
      .select("id")
      .single();
    if (voucher.error) throw voucher.error;
    await u.client
      .from("account_categories")
      .insert({ account_id: voucher.data.id, category_id: u.base.expenseCategoryId });
    const failing = await insertPayment(u.userId, {
      account_id: voucher.data.id,
      category_id: u.base.expenseCategoryId,
      mode: "auto",
    });
    await db()`delete from public.account_categories where account_id = ${voucher.data.id}`;
    const fine = await insertPayment(other.userId, { ...other.exp, mode: "auto" });

    await generate("2027-01-10"); // sin p_user_id: todos los usuarios

    const [bad] = await occurrences(failing);
    expect(bad).toMatchObject({ status: "pending", transaction_id: null });
    const [good] = await occurrences(fine);
    expect(good?.status).toBe("paid");
  });

  it("p_user_id limita la corrida", async () => {
    const u1 = await setup();
    const u2 = await setup();
    const p1 = await insertPayment(u1.userId, u1.exp);
    const p2 = await insertPayment(u2.userId, u2.exp);
    expect(await generate("2027-01-10", u1.userId)).toBe(1);
    expect(await occurrences(p1)).toHaveLength(1);
    expect(await occurrences(p2)).toHaveLength(0);
  });
});
