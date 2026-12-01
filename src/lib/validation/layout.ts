import { z } from "zod";
import { INICIO_WINDOWS } from "@/lib/domain/layout";

const ids = z
  .array(z.enum(INICIO_WINDOWS))
  .max(10)
  .refine((list) => new Set(list).size === list.length, "Ventanas repetidas");

export const layoutInputSchema = z
  .object({ screen: z.literal("inicio"), order: ids, minimized: ids })
  .refine((v) => v.minimized.every((id) => v.order.includes(id)), {
    message: "Ventana minimizada fuera del orden",
    path: ["minimized"],
  });

export type LayoutInput = z.infer<typeof layoutInputSchema>;
