import { describe, expect, it } from "vitest";
import { makeScheduledPaymentSchema } from "./scheduled-payment";

const ACCOUNT_ID = "11111111-1111-4111-8111-111111111111";
const CATEGORY_ID = "22222222-2222-4222-8222-222222222222";
const TODAY = "2026-12-09";
const schema = makeScheduledPaymentSchema(() => TODAY);

const salary = {
  type: "salary",
  kind: "income",
  name: "Sueldo",
  amount: "12000",
  days: [15, 31],
  mode: "auto",
  accountId: ACCOUNT_ID,
  categoryId: CATEGORY_ID,
  startsOn: "2026-12-10",
};
const msi = {
  type: "installment",
  kind: "expense",
  name: "Laptop",
  days: [5],
  mode: "manual",
  accountId: ACCOUNT_ID,
  categoryId: CATEGORY_ID,
  startsOn: "2026-12-10",
  installments: { months: 12, alreadyPaid: 0, total: "12000" },
};

function firstError(input: unknown): string | undefined {
  const r = schema.safeParse(input);
  return r.success ? undefined : r.error.issues[0]?.message;
}

describe("scheduledPaymentSchema", () => {
  it("acepta un sueldo quincenal y convierte el monto a centavos", () => {
    const r = schema.safeParse(salary);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.amountCents).toBe(1_200_000);
      expect(r.data.days).toEqual([15, 31]);
      expect(r.data.installments).toBeNull();
    }
  });

  it("ordena y quita días repetidos", () => {
    const r = schema.safeParse({ ...salary, days: [31, 15, 15] });
    expect(r.success && r.data.days).toEqual([15, 31]);
  });

  it("sin fecha de inicio usa hoy", () => {
    const rest: Partial<typeof salary> = { ...salary };
    delete rest.startsOn;
    const r = schema.safeParse(rest);
    expect(r.success && r.data.startsOn).toBe(TODAY);
  });

  it("nombre vacío", () => {
    expect(firstError({ ...salary, name: "  " })).toBe("Escribe un nombre");
  });

  it("monto 0 o ilegible", () => {
    expect(firstError({ ...salary, amount: "0" })).toBe("El monto debe ser mayor a 0");
    expect(firstError({ ...salary, amount: "abc" })).toBe("El monto debe ser mayor a 0");
  });

  it("monto de un cobro mayor a $1,000,000", () => {
    expect(firstError({ ...salary, amount: "1000000.01" })).toBe("El monto máximo es $1,000,000");
    expect(schema.safeParse({ ...salary, amount: "1000000" }).success).toBe(true);
  });

  it("sin días", () => {
    expect(firstError({ ...salary, days: [] })).toBe("Elige al menos un día");
  });

  it("3 días", () => {
    expect(firstError({ ...salary, days: [1, 10, 20] })).toBe("Máximo 2 días al mes");
  });

  it("día 32 o 0", () => {
    expect(firstError({ ...salary, days: [32] })).toBe("Día inválido");
    expect(firstError({ ...salary, days: [0] })).toBe("Día inválido");
  });

  it("fecha de inicio pasada", () => {
    expect(firstError({ ...salary, startsOn: "2026-12-08" })).toBe(
      "La fecha de inicio no puede ser pasada",
    );
    expect(schema.safeParse({ ...salary, startsOn: TODAY }).success).toBe(true);
  });

  it("fecha de inicio mal formada", () => {
    expect(firstError({ ...salary, startsOn: "2026-02-31" })).toBe("Elige una fecha válida");
  });

  it("suscripción de tipo ingreso", () => {
    expect(firstError({ ...salary, type: "subscription", kind: "income" })).toBe(
      "Una suscripción es un gasto",
    );
  });

  it("sueldo de tipo gasto", () => {
    expect(firstError({ ...salary, kind: "expense" })).toBe("Un sueldo es un ingreso");
  });

  describe("MSI", () => {
    it("válido: calcula total, meses y cuota", () => {
      const r = schema.safeParse(msi);
      expect(r.success).toBe(true);
      if (r.success) {
        expect(r.data.installments).toEqual({ months: 12, alreadyPaid: 0, totalCents: 1_200_000 });
        expect(r.data.amountCents).toBe(100_000);
      }
    });

    it("2 días al mes", () => {
      expect(firstError({ ...msi, days: [5, 20] })).toBe("Un MSI se paga un solo día al mes");
    });

    it("meses 1 o 61", () => {
      expect(firstError({ ...msi, installments: { ...msi.installments, months: 1 } })).toBe(
        "De 2 a 60 meses",
      );
      expect(firstError({ ...msi, installments: { ...msi.installments, months: 61 } })).toBe(
        "De 2 a 60 meses",
      );
    });

    it("pagos hechos >= meses", () => {
      expect(firstError({ ...msi, installments: { ...msi.installments, alreadyPaid: 12 } })).toBe(
        "Los pagos hechos deben ser menos que los meses",
      );
    });

    it("sin total", () => {
      expect(firstError({ ...msi, installments: { ...msi.installments, total: "" } })).toBe(
        "Escribe el total de la compra",
      );
    });

    it("total mayor a $10,000,000", () => {
      expect(
        firstError({ ...msi, installments: { ...msi.installments, total: "10000000.01" } }),
      ).toBe("El total máximo es $10,000,000");
    });

    it("sin bloque de MSI", () => {
      const rest: Partial<typeof msi> = { ...msi };
      delete rest.installments;
      expect(firstError(rest)).toBe("Escribe el total de la compra");
    });

    it("MSI de tipo ingreso", () => {
      expect(firstError({ ...msi, kind: "income" })).toBe("Un MSI es un gasto");
    });
  });
});
