import { z } from "zod";
import { parseSignedAmountToCents } from "@/lib/domain/money";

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
    type: z.enum(["cash", "debit", "credit"], { error: "Elige un tipo de cuenta" }),
    /** Texto tecleado; vacío cuenta como 0. Acepta negativos (deuda de tarjeta). */
    initialBalance: z.string().max(40, "Saldo inválido"),
    /**
     * Modo privado: el formulario no conoce el saldo guardado. Con true y el campo vacío,
     * initialBalanceCents queda undefined y la edición no toca el saldo.
     */
    keepBalance: z.boolean().optional(),
  })
  .transform((v, ctx) => {
    const raw = v.initialBalance.trim();
    if (raw === "" && v.keepBalance) {
      return { name: v.name, type: v.type, initialBalanceCents: undefined };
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
    return { name: v.name, type: v.type, initialBalanceCents: cents };
  });
export type AccountInput = z.output<typeof accountInputSchema>;
