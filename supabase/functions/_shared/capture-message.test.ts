import { describe, expect, it } from "vitest";
import {
  amountNumberToCents as domainAmountNumberToCents,
  formatMXN as domainFormatMXN,
} from "@/lib/domain/money";
import { CAPTURE_ERRORS, formatCaptureMessage } from "./capture-message.ts";
import { amountNumberToCents, formatMXN } from "./money.ts";

describe("formatCaptureMessage", () => {
  it("gasto: signo menos U+2212", () => {
    expect(
      formatCaptureMessage({ categoryName: "Comida", amountCents: 14550, kind: "expense" }),
    ).toBe("✓ Comida −$145.50");
  });

  it("ingreso: signo más y sin .00", () => {
    expect(
      formatCaptureMessage({ categoryName: "Sueldo", amountCents: 100000, kind: "income" }),
    ).toBe("✓ Sueldo +$1,000");
  });

  it("duplicado: avisa que ya estaba registrado", () => {
    expect(
      formatCaptureMessage({
        categoryName: "Comida",
        amountCents: 14550,
        kind: "expense",
        duplicate: true,
      }),
    ).toBe("✓ Ya registrado: Comida −$145.50");
  });
});

describe("formatCaptureMessage con cuenta", () => {
  it("agrega « · cuenta» al final", () => {
    expect(
      formatCaptureMessage({
        categoryName: "Comida",
        amountCents: 14550,
        kind: "expense",
        accountName: "Crédito",
      }),
    ).toBe("✓ Comida −$145.50 · Crédito");
  });

  it("duplicado con cuenta", () => {
    expect(
      formatCaptureMessage({
        categoryName: "Sueldo",
        amountCents: 100000,
        kind: "income",
        duplicate: true,
        accountName: "Débito",
      }),
    ).toBe("✓ Ya registrado: Sueldo +$1,000 · Débito");
  });
});

describe("CAPTURE_ERRORS", () => {
  it("mensajes exactos", () => {
    expect(CAPTURE_ERRORS.unauthorized).toBe(
      "Token inválido. Revisa el Atajo en Ajustes › Atajo de iOS.",
    );
    expect(CAPTURE_ERRORS.invalidAmount).toBe(
      "El monto debe ser mayor a 0 y hasta $100,000, con máximo 2 decimales.",
    );
    expect(CAPTURE_ERRORS.unknownCategory("Viajes")).toBe("No existe el rubro «Viajes».");
    expect(CAPTURE_ERRORS.noDefaultAccount).toBe(
      "Elige una cuenta para el Atajo en Ajustes › Cuentas.",
    );
    expect(CAPTURE_ERRORS.unknownAccount("Ahorro")).toBe("No existe la cuenta «Ahorro».");
    expect(CAPTURE_ERRORS.invalidBody).toBe("Faltan datos: monto, rubro e idempotency_key.");
    expect(CAPTURE_ERRORS.rateLimited).toBe("Demasiadas capturas seguidas. Espera un minuto.");
    expect(CAPTURE_ERRORS.internal).toBe(
      "No se guardó. Intenta de nuevo: nada se registró dos veces.",
    );
  });
});

describe("paridad _shared/money.ts ↔ src/lib/domain/money.ts", () => {
  const amounts = [
    0,
    -5,
    0.001,
    0.01,
    0.1,
    0.29,
    1,
    1.005,
    19.99,
    145.5,
    145.555,
    999.99,
    1234.56,
    50000.1,
    99999.99,
    100000,
    100000.01,
    1e9,
    Number.NaN,
    Number.POSITIVE_INFINITY,
  ];

  it.each(amounts)("amountNumberToCents(%s)", (n) => {
    expect(amountNumberToCents(n)).toBe(domainAmountNumberToCents(n));
  });

  const cents = [
    0, 1, 5, 10, 99, 100, 14550, 100000, 123456, 1000000, 9999999, -1, -14550, -100000, 123456789,
    10000000, 50, 2005, 999, 100001,
  ];

  it.each(cents)("formatMXN(%s)", (c) => {
    expect(formatMXN(c)).toBe(domainFormatMXN(c));
    expect(formatMXN(c, { hidden: true })).toBe(domainFormatMXN(c, { hidden: true }));
  });
});

describe("CAPTURE_ERRORS.voucherCategory", () => {
  it("nombra los rubros permitidos", () => {
    expect(CAPTURE_ERRORS.voucherCategory("Comida, Salidas, Súper")).toBe(
      "Vales solo para: Comida, Salidas, Súper.",
    );
  });
});
