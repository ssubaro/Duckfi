import { z } from "zod";
import { parseAmountToCents } from "@/lib/domain/money";
import { fromDateTimeLocalInput } from "@/lib/domain/period";

// Segundos y fracciones opcionales: iOS puede enviarlos en datetime-local; se guardan al minuto.
const LOCAL_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/;

/** Número bien formado pero por encima del tope que acepta parseAmountToCents. */
function isOverMax(text: string): boolean {
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!m) return false;
  return Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0")) > 1_000_000_000;
}

/**
 * Campos del formulario (texto) → datos listos para la BD. `amount` es el texto del teclado,
 * `occurredAt` el valor de un `datetime-local` en hora de CDMX; sale como ISO UTC.
 */
export const transactionInputSchema = z
  .object({
    kind: z.enum(["income", "expense"], { error: "Elige gasto o ingreso" }),
    amount: z.string({ error: "Escribe un monto mayor a 0" }),
    occurredAt: z
      .string({ error: "Elige fecha y hora válidas" })
      .regex(LOCAL_DATE_TIME, "Elige fecha y hora válidas"),
    accountId: z.uuid({ error: "Elige una cuenta" }),
    categoryId: z.uuid({ error: "Elige un rubro" }),
    note: z.string().trim().max(280, "Máximo 280 caracteres").optional(),
  })
  .transform((v, ctx) => {
    const amountCents = parseAmountToCents(v.amount);
    if (amountCents === null) {
      ctx.addIssue({
        code: "custom",
        path: ["amount"],
        message: isOverMax(v.amount)
          ? "El monto máximo es $10,000,000.00"
          : "Escribe un monto mayor a 0",
      });
      return z.NEVER;
    }
    const occurredAt = fromDateTimeLocalInput(v.occurredAt);
    if (Number.isNaN(Date.parse(occurredAt))) {
      ctx.addIssue({
        code: "custom",
        path: ["occurredAt"],
        message: "Elige fecha y hora válidas",
      });
      return z.NEVER;
    }
    return {
      kind: v.kind,
      amountCents,
      occurredAt,
      accountId: v.accountId,
      categoryId: v.categoryId,
      note: v.note ? v.note : null,
    };
  });
export type TransactionInput = z.output<typeof transactionInputSchema>;
