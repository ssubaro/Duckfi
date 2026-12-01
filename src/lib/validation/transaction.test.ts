import { describe, expect, it } from "vitest";
import { transactionInputSchema } from "./transaction";

const ACCOUNT = "d0c0f1d0-0000-4000-8000-0000000000a2";
const CATEGORY = "d0c0f1d0-0000-4000-8000-0000000000c1";

const valid = {
  kind: "expense",
  amount: "145.50",
  occurredAt: "2026-12-01T18:24",
  accountId: ACCOUNT,
  categoryId: CATEGORY,
  note: "",
};

function firstError(input: unknown): string | undefined {
  const r = transactionInputSchema.safeParse(input);
  return r.success ? undefined : r.error.issues[0]?.message;
}

describe("transactionInputSchema", () => {
  it("convierte monto a centavos y la fecha local de CDMX a ISO UTC", () => {
    const r = transactionInputSchema.parse(valid);
    expect(r).toEqual({
      kind: "expense",
      amountCents: 14550,
      occurredAt: "2026-12-02T00:24:00.000Z",
      accountId: ACCOUNT,
      categoryId: CATEGORY,
      note: null,
    });
  });

  it.each(["2026-12-01T18:24:37", "2026-12-01T18:24:37.512"])(
    "acepta segundos y fracciones (iOS puede enviarlos): %s",
    (occurredAt) => {
      expect(transactionInputSchema.parse({ ...valid, occurredAt }).occurredAt).toBe(
        "2026-12-02T00:24:00.000Z",
      );
    },
  );

  it.each(["2026-12-01T18:24:", "2026-12-01T18:24:3", "2026-12-01T18:24:37.", "2026-12-01T18"])(
    "rechaza horas mal formadas: %s",
    (occurredAt) => {
      expect(firstError({ ...valid, occurredAt })).toBe("Elige fecha y hora válidas");
    },
  );

  it("recorta la nota y la conserva", () => {
    expect(transactionInputSchema.parse({ ...valid, note: "  tacos  " }).note).toBe("tacos");
  });

  it("monto 0 → Escribe un monto mayor a 0", () => {
    expect(firstError({ ...valid, amount: "0" })).toBe("Escribe un monto mayor a 0");
    expect(firstError({ ...valid, amount: "" })).toBe("Escribe un monto mayor a 0");
    expect(firstError({ ...valid, amount: "abc" })).toBe("Escribe un monto mayor a 0");
  });

  it("tope de $10,000,000.00: pasa en el límite y da un mensaje propio arriba", () => {
    expect(transactionInputSchema.parse({ ...valid, amount: "10000000.00" }).amountCents).toBe(
      1_000_000_000,
    );
    expect(firstError({ ...valid, amount: "10000000.01" })).toBe(
      "El monto máximo es $10,000,000.00",
    );
    expect(firstError({ ...valid, amount: "99999999.99" })).toBe(
      "El monto máximo es $10,000,000.00",
    );
  });

  it("nota de 281 caracteres → error; 280 pasa", () => {
    expect(firstError({ ...valid, note: "a".repeat(281) })).toBe("Máximo 280 caracteres");
    expect(transactionInputSchema.safeParse({ ...valid, note: "a".repeat(280) }).success).toBe(
      true,
    );
  });

  it("exige tipo, cuenta, rubro y fecha válidos", () => {
    expect(firstError({ ...valid, kind: "otro" })).toBe("Elige gasto o ingreso");
    expect(firstError({ ...valid, accountId: "x" })).toBe("Elige una cuenta");
    expect(firstError({ ...valid, categoryId: "" })).toBe("Elige un rubro");
    expect(firstError({ ...valid, occurredAt: "ayer" })).toBe("Elige fecha y hora válidas");
  });
});
