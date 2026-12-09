import { afterAll, describe, expect, it } from "vitest";
import { fetchScheduled } from "@/lib/data/scheduled-queries";
import { createTestUser, deleteTestUsers, uniqueEmail } from "./helpers";
import { closeDb, db, insertPayment, seedPaymentBase } from "./scheduled-helpers";

const ids: string[] = [];

afterAll(async () => {
  await closeDb();
  await deleteTestUsers(ids);
});

describe("fetchScheduled", () => {
  it("mapea pagos y ocurrencias; otro usuario no ve nada", async () => {
    const u = await createTestUser(uniqueEmail("sch-read"));
    const other = await createTestUser(uniqueEmail("sch-read-b"));
    ids.push(u.userId, other.userId);
    const base = await seedPaymentBase(u.client);
    const vales = await u.client
      .from("accounts")
      .insert({ name: "Vales", type: "voucher", monthly_amount_cents: 100000, renewal_day: 1 })
      .select("id")
      .single();
    if (vales.error) throw vales.error;
    const link = await u.client
      .from("account_categories")
      .insert({ account_id: vales.data.id, category_id: base.expenseCategoryId });
    if (link.error) throw link.error;

    const sub = await insertPayment(u.userId, {
      account_id: vales.data.id,
      category_id: base.expenseCategoryId,
      name: "Netflix",
      days: [10],
      starts_on: "2026-12-01",
      generated_through: "2026-12-10",
    });
    const msi = await insertPayment(u.userId, {
      account_id: base.accountId,
      category_id: base.expenseCategoryId,
      type: "installment",
      name: "Laptop",
      amount_cents: 100000,
      days: [15],
      mode: "auto",
      starts_on: "2026-12-01",
      installments_total: 12,
      installments_paid_before: 3,
      total_cents: 1200000,
    });
    const sql = db();
    await sql`insert into public.scheduled_occurrences (user_id, scheduled_payment_id, due_date, amount_cents, status)
      values (${u.userId}, ${sub}, '2026-12-10', 10000, 'pending'),
             (${u.userId}, ${msi}, '2026-11-15', 100000, 'paid'),
             (${u.userId}, ${msi}, '2026-12-15', 100000, 'pending')`;

    const { payments, occurrences, rows } = await fetchScheduled(u.client, "2026-12-20");
    expect(payments).toHaveLength(2);
    const pSub = payments.find((p) => p.id === sub);
    const pMsi = payments.find((p) => p.id === msi);
    expect(pSub).toMatchObject({
      name: "Netflix",
      kind: "expense",
      type: "subscription",
      amountCents: 10000,
      days: [10],
      mode: "manual",
      status: "active",
      generatedThrough: "2026-12-10",
      isVoucherAccount: true,
      installment: null,
    });
    expect(pMsi).toMatchObject({
      isVoucherAccount: false,
      generatedThrough: "2026-11-30",
      installment: { total: 12, paidBefore: 3, totalCents: 1200000 },
    });
    expect(occurrences).toHaveLength(3);
    expect(occurrences.find((o) => o.dueDate === "2026-12-10")).toMatchObject({
      paymentId: sub,
      amountCents: 10000,
      status: "pending",
    });
    const rMsi = rows.find((r) => r.id === msi);
    expect(rMsi).toMatchObject({
      accountId: base.accountId,
      categoryId: base.expenseCategoryId,
      startsOn: "2026-12-01",
      paidCount: 1,
      pendingCount: 1,
    });
    expect(rows.find((r) => r.id === sub)).toMatchObject({ paidCount: 0, pendingCount: 1 });

    const none = await fetchScheduled(other.client, "2026-12-20");
    expect(none).toEqual({ payments: [], occurrences: [], rows: [] });
  });

  it("ocurrencias: ventana de 62 días más todas las pendientes", async () => {
    const u = await createTestUser(uniqueEmail("sch-win"));
    ids.push(u.userId);
    const base = await seedPaymentBase(u.client);
    const pid = await insertPayment(u.userId, {
      account_id: base.accountId,
      category_id: base.expenseCategoryId,
      starts_on: "2026-01-01",
    });
    await db()`insert into public.scheduled_occurrences (user_id, scheduled_payment_id, due_date, amount_cents, status)
      values (${u.userId}, ${pid}, '2026-01-10', 10000, 'paid'),
             (${u.userId}, ${pid}, '2026-02-10', 10000, 'pending'),
             (${u.userId}, ${pid}, '2026-12-10', 10000, 'paid')`;
    const { occurrences, rows } = await fetchScheduled(u.client, "2026-12-20");
    expect(occurrences.map((o) => o.dueDate).sort()).toEqual(["2026-02-10", "2026-12-10"]);
    // paidCount cuenta todo el historial, no solo la ventana.
    expect(rows[0]).toMatchObject({ paidCount: 2, pendingCount: 1 });
  });
});
