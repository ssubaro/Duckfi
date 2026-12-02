import { z } from "zod";

const NAME_ERROR = "Escribe un nombre de 1 a 40 caracteres";

export const habitInputSchema = z.object({
  name: z.string().trim().min(1, NAME_ERROR).max(40, NAME_ERROR),
  categoryIds: z
    .array(z.uuid("Rubro inválido"))
    .max(6, "Vincula máximo 6 rubros")
    .refine((ids) => new Set(ids).size === ids.length, "No repitas rubros"),
});
export type HabitInput = z.infer<typeof habitInputSchema>;

export const habitLogInputSchema = z.object({
  habitId: z.uuid("Hábito no encontrado"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida"),
  done: z.boolean({ error: "Datos inválidos" }),
});
export type HabitLogInput = z.infer<typeof habitLogInputSchema>;
