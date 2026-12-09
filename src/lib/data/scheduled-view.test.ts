import { describe, expect, it } from "vitest";
import type { ScheduledPaymentRow } from "./scheduled-queries";
import { groupPayments, paymentSubtitle } from "./scheduled-view";

function row(over: Partial<ScheduledPaymentRow>): ScheduledPaymentRow {
  return {
    id: "p",
    name: "Netflix",
    kind: "expense",
    type: "subscription",
    amountCents: 10000,
    days: [10],
    mode: "manual",
    status: "active",
    generatedThrough: "2026-12-01",
    isVoucherAccount: false,
    installment: null,
    accountId: "a",
    categoryId: "c",
    startsOn: "2026-12-01",
    paidCount: 0,
    pendingCount: 0,
    ...over,
  };
}

describe("groupPayments", () => {
  it("separa ingresos, suscripciones (incluye other) y MSI", () => {
    const g = groupPayments([
      row({ id: "1", kind: "income", type: "salary" }),
      row({ id: "2", type: "installment" }),
      row({ id: "3", type: "subscription" }),
      row({ id: "4", type: "other" }),
      row({ id: "5", kind: "income", type: "other" }),
    ]);
    expect(g.income.map((r) => r.id)).toEqual(["1", "5"]);
    expect(g.installments.map((r) => r.id)).toEqual(["2"]);
    expect(g.subscriptions.map((r) => r.id)).toEqual(["3", "4"]);
  });

  it("excluye canceladas y deja pausadas y terminadas", () => {
    const g = groupPayments([
      row({ id: "a", status: "cancelled" }),
      row({ id: "b", status: "paused" }),
      row({ id: "c", type: "installment", status: "finished" }),
    ]);
    expect(g.subscriptions.map((r) => r.id)).toEqual(["b"]);
    expect(g.installments.map((r) => r.id)).toEqual(["c"]);
  });

  it("activos primero y luego por nombre", () => {
    const g = groupPayments([
      row({ id: "1", name: "Zeta", status: "active" }),
      row({ id: "2", name: "Alfa", status: "paused" }),
      row({ id: "3", name: "Beta", status: "active" }),
      row({ id: "4", name: "Cuarto", status: "paused" }),
    ]);
    expect(g.subscriptions.map((r) => r.id)).toEqual(["3", "1", "2", "4"]);
  });
});

describe("paymentSubtitle", () => {
  const msi = (over: Partial<ScheduledPaymentRow> = {}) =>
    row({
      type: "installment",
      days: [15],
      installment: { total: 12, paidBefore: 3, totalCents: 1200000 },
      ...over,
    });

  it("MSI con 3 hechas antes", () => {
    expect(paymentSubtitle(msi(), false)).toBe("Pago 4 de 12 · día 15");
  });
  it("MSI suma los pagos anotados", () => {
    expect(paymentSubtitle(msi({ paidCount: 2 }), false)).toBe("Pago 6 de 12 · día 15");
  });
  it("MSI terminado", () => {
    expect(paymentSubtitle(msi({ status: "finished", paidCount: 9 }), false)).toBe(
      "12 de 12 · terminado",
    );
  });
  it("pausado agrega en pausa", () => {
    expect(paymentSubtitle(msi({ status: "paused" }), false)).toBe(
      "Pago 4 de 12 · día 15 · en pausa",
    );
  });
  it("pagos normales: días y modo", () => {
    expect(paymentSubtitle(row({ days: [15, 31], mode: "auto" }), false)).toBe(
      "Días 15 y 31 · automático",
    );
    expect(paymentSubtitle(row({ days: [5] }), false)).toBe("Día 5 · manual");
  });
  it("hidden no cambia el subtítulo", () => {
    expect(paymentSubtitle(msi(), true)).toBe(paymentSubtitle(msi(), false));
  });
});
