import { z } from "zod";
import { parseAmountToCents } from "@/lib/domain/money";
import { todayLocal, type LocalDate } from "@/lib/domain/period";

/** Tope de un cobro: $1,000,000 (decisión 11 del plan). */
export const MAX_PAYMENT_CENTS = 100_000_000;
/** Tope del total de un MSI: $10,000,000. */
export const MAX_INSTALLMENT_TOTAL_CENTS = 1_000_000_000;

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function isRealDate(text: string): boolean {
  const m = DATE.exec(text);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

/** Texto numérico bien formado pero por encima del tope que acepta parseAmountToCents. */
function isOverParseMax(text: string): boolean {
  const m = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text.replace(/[\s$,]/g, ""));
  if (!m) return false;
  return Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0")) > 1_000_000_000;
}

const installmentsSchema = z.object({
  months: z.number({ error: "De 2 a 60 meses" }),
  alreadyPaid: z.number({ error: "Los pagos hechos deben ser menos que los meses" }).default(0),
  total: z.string({ error: "Escribe el total de la compra" }),
});

const baseSchema = z.object({
  type: z.enum(["salary", "subscription", "installment", "other"], { error: "Elige un tipo" }),
  kind: z.enum(["income", "expense"], { error: "Elige gasto o ingreso" }),
  name: z
    .string({ error: "Escribe un nombre" })
    .trim()
    .min(1, "Escribe un nombre")
    .max(60, "Máximo 60 caracteres"),
  amount: z.string().optional(),
  days: z.array(z.number(), { error: "Elige al menos un día" }),
  mode: z.enum(["auto", "manual"], { error: "Elige cómo se anota" }),
  accountId: z.uuid({ error: "Elige una cuenta" }),
  categoryId: z.uuid({ error: "Elige un rubro" }),
  startsOn: z.string().optional(),
  installments: installmentsSchema.optional(),
});

/**
 * Formulario de un pago programado (texto del teclado) → datos listos para la RPC.
 * `getToday` se inyecta para poder probar la regla de "fecha de inicio no pasada".
 */
export function makeScheduledPaymentSchema(getToday: () => LocalDate = todayLocal) {
  return baseSchema.transform((v, ctx) => {
    const fail = (path: string, message: string) => {
      ctx.addIssue({ code: "custom", path: [path], message });
      return z.NEVER;
    };

    if (v.type === "subscription" && v.kind !== "expense")
      return fail("kind", "Una suscripción es un gasto");
    if (v.type === "installment" && v.kind !== "expense") return fail("kind", "Un MSI es un gasto");
    if (v.type === "salary" && v.kind !== "income") return fail("kind", "Un sueldo es un ingreso");

    const isMsi = v.type === "installment";
    let amountCents = 0;
    let installments: { months: number; alreadyPaid: number; totalCents: number } | null = null;

    if (!isMsi) {
      const cents = parseAmountToCents(v.amount ?? "");
      if (cents === null) {
        return fail(
          "amount",
          isOverParseMax(v.amount ?? "")
            ? "El monto máximo es $1,000,000"
            : "El monto debe ser mayor a 0",
        );
      }
      if (cents > MAX_PAYMENT_CENTS) return fail("amount", "El monto máximo es $1,000,000");
      amountCents = cents;
    }

    if (v.days.length === 0) return fail("days", "Elige al menos un día");
    if (v.days.some((d) => !Number.isInteger(d) || d < 1 || d > 31))
      return fail("days", "Día inválido");
    const days = [...new Set(v.days)].sort((a, b) => a - b);
    if (isMsi && days.length > 1) return fail("days", "Un MSI se paga un solo día al mes");
    if (days.length > 2) return fail("days", "Máximo 2 días al mes");

    if (isMsi) {
      const i = v.installments;
      if (!i) return fail("installments", "Escribe el total de la compra");
      if (!Number.isInteger(i.months) || i.months < 2 || i.months > 60) {
        return fail("installments", "De 2 a 60 meses");
      }
      if (!Number.isInteger(i.alreadyPaid) || i.alreadyPaid < 0 || i.alreadyPaid >= i.months) {
        return fail("installments", "Los pagos hechos deben ser menos que los meses");
      }
      const totalCents = parseAmountToCents(i.total);
      if (totalCents === null) {
        return fail(
          "installments",
          isOverParseMax(i.total)
            ? "El total máximo es $10,000,000"
            : "Escribe el total de la compra",
        );
      }
      if (totalCents > MAX_INSTALLMENT_TOTAL_CENTS) {
        return fail("installments", "El total máximo es $10,000,000");
      }
      installments = { months: i.months, alreadyPaid: i.alreadyPaid, totalCents };
      amountCents = Math.floor(totalCents / i.months);
    }

    const today = getToday();
    const startsOn = v.startsOn && v.startsOn !== "" ? v.startsOn : today;
    if (!isRealDate(startsOn)) return fail("startsOn", "Elige una fecha válida");
    if (startsOn < today) return fail("startsOn", "La fecha de inicio no puede ser pasada");

    return {
      type: v.type,
      kind: v.kind,
      name: v.name,
      amountCents,
      days,
      mode: v.mode,
      accountId: v.accountId,
      categoryId: v.categoryId,
      startsOn,
      installments,
    };
  });
}

export const scheduledPaymentSchema = makeScheduledPaymentSchema();
export type ScheduledPaymentInput = z.output<typeof scheduledPaymentSchema>;
