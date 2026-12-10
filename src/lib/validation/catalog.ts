import { z } from "zod";
import { parseAmountToCents, parseSignedAmountToCents } from "@/lib/domain/money";

export const categoryInputSchema = z.object({
  name: z.string().trim().min(1, "Escribe un nombre").max(40, "Máximo 40 caracteres"),
  kind: z.enum(["income", "expense"], { error: "Elige ingreso o gasto" }),
  colorIndex: z
    .number({ error: "Elige un color" })
    .int("Elige un color")
    .min(0, "Elige un color")
    .max(5, "Elige un color"),
});
export type CategoryInput = z.infer<typeof categoryInputSchema>;

export const accountInputSchema = z
  .object({
    name: z.string().trim().min(1, "Escribe un nombre").max(60, "Máximo 60 caracteres"),
    type: z.enum(["cash", "debit", "credit", "voucher"], { error: "Elige un tipo de cuenta" }),
    /** Rubros permitidos (solo Vales); en otros tipos se ignoran y la BD borra los vínculos. */
    categoryIds: z.array(z.uuid("Rubro inválido")).max(200).default([]),
    /** Texto tecleado; vacío cuenta como 0. Acepta negativos (deuda de tarjeta). */
    initialBalance: z.string().max(40, "Saldo inválido").default(""),
    /** Solo Vales: monto que se renueva cada mes (texto tecleado, > 0). */
    monthlyAmount: z.string().max(40, "Monto inválido").default(""),
    /** Solo Vales: día del mes en que se renueva (1–31; en meses cortos, el último). */
    renewalDay: z.string().max(10, "El día de renovación va del 1 al 31").default(""),
    /**
     * Modo privado: el formulario no conoce el monto mensual guardado. Con true y el campo vacío,
     * monthlyAmountCents queda undefined y la edición conserva el monto.
     */
    keepMonthly: z.boolean().optional(),
    /**
     * Modo privado: el formulario no conoce el saldo guardado. Con true y el campo vacío,
     * initialBalanceCents queda undefined y la edición no toca el saldo.
     */
    keepBalance: z.boolean().optional(),
  })
  .transform((v, ctx) => {
    if (v.type === "voucher" && v.categoryIds.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["categoryIds"],
        message: "Elige al menos un rubro para los vales",
      });
      return z.NEVER;
    }
    const categoryIds = v.type === "voucher" ? [...new Set(v.categoryIds)] : [];
    if (v.type === "voucher") {
      const rawMonthly = v.monthlyAmount.trim();
      const keep = rawMonthly === "" && v.keepMonthly === true;
      const monthlyAmountCents = keep ? undefined : parseAmountToCents(rawMonthly);
      if (!keep && monthlyAmountCents === null) {
        ctx.addIssue({
          code: "custom",
          path: ["monthlyAmount"],
          message: "Escribe el monto mensual de los vales",
        });
        return z.NEVER;
      }
      const day = /^\d{1,2}$/.test(v.renewalDay.trim()) ? Number(v.renewalDay.trim()) : NaN;
      if (!(day >= 1 && day <= 31)) {
        ctx.addIssue({
          code: "custom",
          path: ["renewalDay"],
          message: "El día de renovación va del 1 al 31",
        });
        return z.NEVER;
      }
      // Los vales no usan saldo inicial: la BD lo guarda en 0.
      return {
        name: v.name,
        type: v.type,
        categoryIds,
        initialBalanceCents: undefined,
        monthlyAmountCents: monthlyAmountCents ?? undefined,
        renewalDay: day,
      };
    }
    const raw = v.initialBalance.trim();
    if (raw === "" && v.keepBalance) {
      return {
        name: v.name,
        type: v.type,
        categoryIds,
        initialBalanceCents: undefined,
        monthlyAmountCents: undefined,
        renewalDay: undefined,
      };
    }
    const cents = raw === "" ? 0 : parseSignedAmountToCents(raw);
    if (cents === null) {
      ctx.addIssue({
        code: "custom",
        path: ["initialBalance"],
        message: "Saldo inválido. Ejemplo: 1,500 o -1,500.50",
      });
      return z.NEVER;
    }
    return {
      name: v.name,
      type: v.type,
      categoryIds,
      initialBalanceCents: cents,
      monthlyAmountCents: undefined,
      renewalDay: undefined,
    };
  });
export type AccountInput = z.output<typeof accountInputSchema>;
