import { z } from "zod";
import { parseAmountToCents } from "@/lib/domain/money";

export const BUDGET_ERROR = "Escribe un monto mayor a $0 y hasta $1,000,000.";
export const MAX_BUDGET_CENTS = 100_000_000;

/** `amount` es el texto del teclado; vacío = quitar el límite (`cents: null`). */
export const budgetInputSchema = z
  .object({
    categoryId: z.uuid({ error: "Rubro no encontrado" }),
    periodType: z.enum(["quincena", "mes"], { error: "Datos inválidos" }),
    amount: z.string({ error: BUDGET_ERROR }),
  })
  .transform((v, ctx) => {
    const text = v.amount.trim();
    let cents: number | null = null;
    if (text !== "") {
      cents = parseAmountToCents(text);
      if (cents === null || cents < 1 || cents > MAX_BUDGET_CENTS) {
        ctx.addIssue({ code: "custom", path: ["amount"], message: BUDGET_ERROR });
        return z.NEVER;
      }
    }
    return { categoryId: v.categoryId, periodType: v.periodType, cents };
  });
export type BudgetInput = z.output<typeof budgetInputSchema>;
