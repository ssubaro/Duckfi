import { z } from "zod";
import { normalizeTemplateNames } from "@/lib/domain/welcome";

/** Plantilla de categorías: recorta y valida con las reglas del dominio (mismo mensaje que el cliente). */
export const templateInputSchema = z
  .object({
    expenses: z.array(z.string()).max(50),
    incomes: z.array(z.string()).max(50),
  })
  .transform((v, ctx) => {
    const result = normalizeTemplateNames(v);
    if (!result.ok) {
      ctx.addIssue({ code: "custom", message: result.error });
      return z.NEVER;
    }
    return { expenses: result.expenses, incomes: result.incomes };
  });
export type TemplateInput = z.output<typeof templateInputSchema>;

/** Cuenta que la bienvenida crea o reutiliza: solo débito o crédito (Efectivo ya existe; Vales tiene su paso). */
export const ensureAccountInputSchema = z.object({
  name: z.string().trim().min(1, "Escribe un nombre").max(60, "Máximo 60 caracteres"),
  type: z.enum(["debit", "credit"], { error: "Elige un tipo de cuenta" }),
});
export type EnsureAccountInput = z.infer<typeof ensureAccountInputSchema>;
