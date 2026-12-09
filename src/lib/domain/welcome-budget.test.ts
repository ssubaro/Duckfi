import { describe, expect, it } from "vitest";
import type { SchedulablePayment } from "./scheduled";
import {
  SAVINGS_PERCENT,
  fixedMonthlyCents,
  fixedPerPeriodCents,
  suggestBudgetCents,
} from "./welcome-budget";

function pay(over: Partial<SchedulablePayment> = {}): SchedulablePayment {
  return {
    id: "p",
    name: "Pago",
    kind: "expense",
    type: "other",
    amountCents: 100000,
    days: [1],
    mode: "auto",
    status: "active",
    generatedThrough: "2026-12-01",
    isVoucherAccount: false,
    installment: null,
    ...over,
  };
}

describe("fixedMonthlyCents", () => {
  it("multiplica el monto por los días al mes", () => {
    expect(
      fixedMonthlyCents([pay({ kind: "income", amountCents: 1000000, days: [15, 31] })], "income"),
    ).toBe(2000000);
    expect(
      fixedMonthlyCents([pay({ kind: "income", amountCents: 1500000, days: [1] })], "income"),
    ).toBe(1500000);
    expect(fixedMonthlyCents([pay({ amountCents: 100000, days: [5] })], "expense")).toBe(100000);
  });

  it("solo cuenta pagos activos", () => {
    const list = (["paused", "cancelled", "finished"] as const).map((status) => pay({ status }));
    expect(fixedMonthlyCents(list, "expense")).toBe(0);
  });

  it("no cuenta cuentas de vales", () => {
    expect(fixedMonthlyCents([pay({ isVoucherAccount: true })], "expense")).toBe(0);
  });

  it("separa ingresos de gastos", () => {
    const list = [
      pay({ kind: "income", amountCents: 500 }),
      pay({ kind: "expense", amountCents: 200 }),
    ];
    expect(fixedMonthlyCents(list, "income")).toBe(500);
    expect(fixedMonthlyCents(list, "expense")).toBe(200);
  });
});

describe("suggestBudgetCents", () => {
  it("ingreso ÷ 2 − 10%", () => {
    expect(SAVINGS_PERCENT).toBe(10);
    expect(suggestBudgetCents(2000000)).toBe(900000);
  });
  it("redondea hacia abajo a $100", () => {
    expect(suggestBudgetCents(1500000)).toBe(670000);
  });
  it("sin ingreso o resultado 0 → null", () => {
    expect(suggestBudgetCents(0)).toBeNull();
    expect(suggestBudgetCents(10000)).toBeNull();
  });
  it("tope de $1,000,000", () => {
    expect(suggestBudgetCents(1_000_000_000)).toBe(100_000_000);
  });
});

describe("fixedPerPeriodCents", () => {
  it("÷ 2 hacia abajo", () => {
    expect(fixedPerPeriodCents(100000)).toBe(50000);
    expect(fixedPerPeriodCents(100001)).toBe(50000);
  });
  it("pagos fijos mayores que lo sugerido no lanzan", () => {
    const suggested = suggestBudgetCents(100000) ?? 0;
    expect(() => fixedPerPeriodCents(10_000_000)).not.toThrow();
    expect(fixedPerPeriodCents(10_000_000)).toBeGreaterThan(suggested);
  });
});
