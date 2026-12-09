import { describe, expect, it } from "vitest";
import type { Period } from "./period";
import {
  committedCents,
  installmentAmounts,
  installmentProgress,
  occurrenceDates,
  upcomingItems,
  type SchedulablePayment,
  type ScheduledOccurrence,
} from "./scheduled";

describe("occurrenceDates", () => {
  it("devuelve la fecha del día dentro del rango", () => {
    expect(occurrenceDates([15], "2026-12-01", "2026-12-31")).toEqual(["2026-12-15"]);
  });

  it("maneja quincena 15 y 31 a través de meses", () => {
    expect(occurrenceDates([15, 31], "2026-12-01", "2027-01-31")).toEqual([
      "2026-12-15",
      "2026-12-31",
      "2027-01-15",
      "2027-01-31",
    ]);
  });

  it("recorta el día 31 en meses cortos", () => {
    expect(occurrenceDates([31], "2027-02-01", "2027-04-30")).toEqual([
      "2027-02-28",
      "2027-03-31",
      "2027-04-30",
    ]);
  });

  it("febrero bisiesto sin repetir", () => {
    expect(occurrenceDates([29, 31], "2028-02-01", "2028-02-29")).toEqual(["2028-02-29"]);
  });

  it("30 y 31 en febrero dan una sola fecha", () => {
    expect(occurrenceDates([30, 31], "2027-02-01", "2027-02-28")).toEqual(["2027-02-28"]);
  });

  it("respeta rango parcial y from > to", () => {
    expect(occurrenceDates([15, 31], "2026-12-16", "2026-12-31")).toEqual(["2026-12-31"]);
    expect(occurrenceDates([15], "2026-12-31", "2026-12-01")).toEqual([]);
  });

  it("cruza de año", () => {
    expect(occurrenceDates([20], "2026-12-25", "2027-01-25")).toEqual(["2027-01-20"]);
  });

  it("incluye ambos extremos", () => {
    expect(occurrenceDates([10], "2026-12-10", "2026-12-10")).toEqual(["2026-12-10"]);
  });
});

describe("installmentAmounts", () => {
  it("el residuo va a la última cuota", () => {
    expect(installmentAmounts(1000, 3)).toEqual([333, 333, 334]);
  });

  it("reparte parejo cuando divide exacto", () => {
    expect(installmentAmounts(120000, 12)).toEqual(Array(12).fill(10000));
  });

  it("no oculta el caso degenerado", () => {
    expect(installmentAmounts(1, 3)).toEqual([0, 0, 1]);
  });

  it.each([
    [1000, 3],
    [99999, 7],
    [120000, 12],
    [5, 5],
    [1234567, 24],
  ])("suma el total (%i en %i)", (total, count) => {
    const parts = installmentAmounts(total, count);
    expect(parts).toHaveLength(count);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(total);
  });
});

describe("installmentProgress", () => {
  it("cuotas previas sin pagar aquí", () => {
    expect(installmentProgress({ total: 12, paidBefore: 3, paidCount: 0 })).toEqual({
      done: 3,
      current: 4,
      remaining: 9,
      finished: false,
    });
  });

  it("termina al completar todas", () => {
    expect(installmentProgress({ total: 12, paidBefore: 3, paidCount: 9 })).toEqual({
      done: 12,
      current: 12,
      remaining: 0,
      finished: true,
    });
  });
});

const period: Period = { type: "quincena", start: "2026-12-01", end: "2026-12-15" };

function pay(over: Partial<SchedulablePayment> = {}): SchedulablePayment {
  return {
    id: "p1",
    name: "Netflix",
    kind: "expense",
    type: "subscription",
    amountCents: 19900,
    days: [14],
    mode: "auto",
    status: "active",
    generatedThrough: "2026-12-09",
    isVoucherAccount: false,
    installment: null,
    ...over,
  };
}

function occ(over: Partial<ScheduledOccurrence> = {}): ScheduledOccurrence {
  return {
    id: "o1",
    paymentId: "p1",
    dueDate: "2026-12-10",
    amountCents: 50000,
    status: "pending",
    ...over,
  };
}

function committed(
  payments: SchedulablePayment[],
  occurrences: ScheduledOccurrence[],
  today = "2026-12-09",
  p: Period = period,
) {
  return committedCents({ payments, occurrences, period: p, today });
}

describe("committedCents", () => {
  it("suma una ocurrencia pendiente del periodo", () => {
    expect(committed([pay({ days: [] })], [occ()])).toBe(50000);
  });

  it("ignora skipped, paid, ingresos y fuera del periodo", () => {
    const payments = [pay({ days: [] })];
    expect(committed(payments, [occ({ status: "skipped" })])).toBe(0);
    expect(committed(payments, [occ({ status: "paid" })])).toBe(0);
    expect(committed(payments, [occ({ dueDate: "2026-12-16" })])).toBe(0);
    expect(committed([pay({ days: [], kind: "income" })], [occ()])).toBe(0);
  });

  it("proyecta fechas aún no generadas de un pago activo", () => {
    expect(committed([pay()], [])).toBe(19900);
  });

  it("no cuenta doble si la ocurrencia ya está pagada", () => {
    expect(
      committed([pay()], [occ({ dueDate: "2026-12-14", status: "paid", amountCents: 19900 })]),
    ).toBe(0);
  });

  it("cuenta el cobro de hoy si el cron aún no corrió", () => {
    expect(committed([pay({ days: [9], generatedThrough: "2026-12-08" })], [])).toBe(19900);
  });

  it("pausado y cancelado no proyectan; pending: pausado suma, cancelado no", () => {
    expect(committed([pay({ status: "paused" })], [])).toBe(0);
    expect(committed([pay({ status: "cancelled" })], [])).toBe(0);
    expect(committed([pay({ status: "paused", days: [] })], [occ()])).toBe(50000);
    expect(committed([pay({ status: "cancelled", days: [] })], [occ()])).toBe(0);
  });

  it("sueldo y cuenta de vales no comprometen", () => {
    expect(committed([pay({ kind: "income", type: "salary", days: [15, 31] })], [])).toBe(0);
    expect(committed([pay({ isVoucherAccount: true })], [])).toBe(0);
    expect(committed([pay({ isVoucherAccount: true, days: [] })], [occ()])).toBe(0);
  });

  it("MSI: la última cuota vale el residuo", () => {
    const msi = pay({
      amountCents: 333,
      days: [3, 6, 12],
      installment: { total: 3, paidBefore: 0, totalCents: 1000 },
    });
    const occurrences = [
      occ({ id: "a", dueDate: "2026-12-03", status: "paid", amountCents: 333 }),
      occ({ id: "b", dueDate: "2026-12-06", status: "pending", amountCents: 333 }),
    ];
    // pendiente 333 + proyectada (la 3.ª) 334
    expect(committed([msi], occurrences)).toBe(333 + 334);
  });

  it("MSI ya generado por completo no proyecta más", () => {
    const msi = pay({
      amountCents: 333,
      days: [12],
      installment: { total: 3, paidBefore: 1, totalCents: 1000 },
    });
    const occurrences = [
      occ({ id: "a", dueDate: "2026-11-12", status: "paid", amountCents: 333 }),
      occ({ id: "b", dueDate: "2026-12-06", status: "pending", amountCents: 333 }),
    ];
    expect(committed([msi], occurrences)).toBe(333);
  });

  it("periodo cerrado compromete 0", () => {
    expect(committed([pay({ days: [] })], [occ()], "2026-12-16")).toBe(0);
  });
});

describe("upcomingItems", () => {
  const base = { today: "2026-12-09" };

  it("manual vencido y manual de hoy son accionables", () => {
    const items = upcomingItems({
      ...base,
      payments: [pay({ mode: "manual", days: [] })],
      occurrences: [
        occ({ id: "a", dueDate: "2026-12-07" }),
        occ({ id: "b", dueDate: "2026-12-09" }),
      ],
    });
    expect(items.map((i) => [i.occurrenceId, i.actionable, i.overdue])).toEqual([
      ["a", true, true],
      ["b", true, false],
    ]);
  });

  it("automático futuro y manual futuro sin generar no son accionables", () => {
    const items = upcomingItems({
      ...base,
      payments: [
        pay({ id: "p1", name: "Auto", days: [12] }),
        pay({ id: "p2", name: "Manual", mode: "manual", days: [13] }),
      ],
      occurrences: [],
    });
    expect(items).toMatchObject([
      { paymentId: "p1", dueDate: "2026-12-12", actionable: false, occurrenceId: null },
      { paymentId: "p2", dueDate: "2026-12-13", actionable: false, occurrenceId: null },
    ]);
  });

  it("limita a 7 días y respeta el parámetro days", () => {
    const payments = [pay({ days: [17] })];
    expect(upcomingItems({ ...base, payments, occurrences: [] })).toEqual([]);
    expect(upcomingItems({ ...base, payments, occurrences: [], days: 8 })).toHaveLength(1);
    expect(
      upcomingItems({ ...base, payments: [pay({ days: [16] })], occurrences: [] }),
    ).toHaveLength(1);
  });

  it("ingresos: automático no aparece, manual pendiente sí", () => {
    const auto = pay({ kind: "income", type: "salary", days: [] });
    const manual = pay({ id: "p2", kind: "income", type: "other", mode: "manual", days: [] });
    const items = upcomingItems({
      ...base,
      payments: [auto, manual],
      occurrences: [
        occ({ id: "a", paymentId: "p1" }),
        occ({ id: "b", paymentId: "p2", dueDate: "2026-12-09" }),
      ],
    });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ occurrenceId: "b", kind: "income", actionable: true });
  });

  it("skipped, paid y pagos cancelados no aparecen", () => {
    const items = upcomingItems({
      ...base,
      payments: [pay({ days: [] }), pay({ id: "p2", status: "cancelled", days: [] })],
      occurrences: [
        occ({ id: "a", status: "skipped" }),
        occ({ id: "b", status: "paid" }),
        occ({ id: "c", paymentId: "p2" }),
      ],
    });
    expect(items).toEqual([]);
  });

  it("ordena por fecha y luego nombre", () => {
    const items = upcomingItems({
      ...base,
      payments: [
        pay({ id: "p1", name: "Zeta", days: [11] }),
        pay({ id: "p2", name: "Alfa", days: [11] }),
        pay({ id: "p3", name: "Beta", days: [10] }),
      ],
      occurrences: [],
    });
    expect(items.map((i) => i.name)).toEqual(["Beta", "Alfa", "Zeta"]);
  });

  it("MSI proyectado usa el residuo en la última cuota", () => {
    const msi = pay({
      amountCents: 333,
      days: [12],
      installment: { total: 3, paidBefore: 2, totalCents: 1000 },
    });
    const items = upcomingItems({ ...base, payments: [msi], occurrences: [] });
    expect(items[0]?.amountCents).toBe(334);
  });

  it("MSI con cuotas viejas fuera de la ventana usa generatedCount, no solo las ocurrencias recibidas", () => {
    const msi = pay({
      amountCents: 333,
      days: [12],
      installment: { total: 3, paidBefore: 0, totalCents: 1000, generatedCount: 2 },
    });
    const items = upcomingItems({ ...base, payments: [msi], occurrences: [] });
    expect(items[0]?.amountCents).toBe(334);
  });
});
