import { describe, expect, it } from "vitest";
import type { UpcomingItem } from "@/lib/domain/scheduled";
import { dueLabel, porPagarRows } from "./por-pagar-rows";

const TODAY = "2026-12-09";

function item(over: Partial<UpcomingItem> = {}): UpcomingItem {
  return {
    key: "k1",
    paymentId: "p1",
    occurrenceId: "o1",
    name: "Netflix",
    kind: "expense",
    amountCents: 19_900,
    dueDate: TODAY,
    mode: "manual",
    actionable: true,
    overdue: false,
    ...over,
  };
}

describe("dueLabel", () => {
  it("Hoy, Mañana, día de la semana y vencido", () => {
    expect(dueLabel("2026-12-09", TODAY)).toBe("Hoy");
    expect(dueLabel("2026-12-10", TODAY)).toBe("Mañana");
    expect(dueLabel("2026-12-11", TODAY)).toBe("Vie 11 dic");
    expect(dueLabel("2026-12-07", TODAY)).toBe("Vencido · 7 dic");
  });
});

describe("porPagarRows", () => {
  it("arma etiquetas sin montos crudos", () => {
    const [row] = porPagarRows([item()], TODAY, false);
    expect(row).toEqual({
      key: "k1",
      occurrenceId: "o1",
      name: "Netflix",
      kind: "expense",
      amountLabel: "$199",
      dueLabel: "Hoy",
      overdue: false,
      actionable: true,
      mode: "manual",
    });
  });

  it("con hidden el monto es $■■■■", () => {
    const [row] = porPagarRows([item()], TODAY, true);
    expect(row?.amountLabel).toBe("$■■■■");
    expect(JSON.stringify(row)).not.toContain("199");
  });

  it("un vencido lleva overdue y la fecha", () => {
    const [row] = porPagarRows([item({ dueDate: "2026-12-07", overdue: true })], TODAY, false);
    expect(row).toMatchObject({ overdue: true, dueLabel: "Vencido · 7 dic" });
  });
});
