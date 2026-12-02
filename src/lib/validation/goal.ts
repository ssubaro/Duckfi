import { z } from "zod";
import { parseAmountToCents } from "@/lib/domain/money";

const NAME_ERROR = "Escribe un nombre de 1 a 40 caracteres";
export const TARGET_ERROR = "Escribe una meta mayor a $0 y hasta $10,000,000.";
const MAX_TARGET_CENTS = 1_000_000_000;
const DATE_ERROR = "Elige una fecha válida";
const LOCAL_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Fecha de calendario real (rechaza 2027-02-30). */
function isRealDate(value: string): boolean {
  if (!LOCAL_DATE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

const localDate = z.string({ error: DATE_ERROR }).refine(isRealDate, DATE_ERROR);

export const goalInputSchema = z
  .object({
    name: z.string({ error: NAME_ERROR }).trim().min(1, NAME_ERROR).max(40, NAME_ERROR),
    target: z.string({ error: TARGET_ERROR }),
    // Se acepta una fecha pasada: la meta sale "tarde".
    targetDate: localDate,
    /** Edit in private mode: the saved target never reached the client; empty keeps it. */
    keepTarget: z.boolean().optional(),
  })
  .transform((v, ctx) => {
    if (v.keepTarget && v.target.trim() === "") {
      return { name: v.name, targetCents: undefined, targetDate: v.targetDate };
    }
    const targetCents = parseAmountToCents(v.target);
    if (targetCents === null || targetCents > MAX_TARGET_CENTS) {
      ctx.addIssue({ code: "custom", path: ["target"], message: TARGET_ERROR });
      return z.NEVER;
    }
    return { name: v.name, targetCents, targetDate: v.targetDate };
  });
export type GoalInput = z.output<typeof goalInputSchema>;

export const contributionInputSchema = z
  .object({
    goalId: z.uuid({ error: "Meta no encontrada" }),
    amount: z.string({ error: "Escribe un monto mayor a 0" }),
    date: localDate,
  })
  .transform((v, ctx) => {
    const amountCents = parseAmountToCents(v.amount);
    if (amountCents === null) {
      ctx.addIssue({ code: "custom", path: ["amount"], message: "Escribe un monto mayor a 0" });
      return z.NEVER;
    }
    return { goalId: v.goalId, amountCents, date: v.date };
  });
export type ContributionInput = z.output<typeof contributionInputSchema>;
