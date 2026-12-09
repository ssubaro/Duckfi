import { z } from "zod";

/** Campos de /registro. La contraseña sigue el mínimo de Auth (config.jsonc: 8). */
export const signupSchema = z.object({
  displayName: z
    .string({ error: "Escribe tu nombre" })
    .trim()
    .min(1, "Escribe tu nombre")
    .max(40, "Máximo 40 caracteres"),
  email: z.email({ error: "Escribe un correo válido" }),
  password: z
    .string({ error: "Mínimo 8 caracteres" })
    .min(8, "Mínimo 8 caracteres")
    .max(200, "Máximo 200 caracteres"),
  inviteCode: z
    .string({ error: "Escribe tu código de invitación" })
    .trim()
    .min(1, "Escribe tu código de invitación")
    .max(100, "Escribe tu código de invitación"),
  privacy: z.literal("on", { error: "Acepta el aviso de privacidad" }),
});

export type SignupInput = z.infer<typeof signupSchema>;
