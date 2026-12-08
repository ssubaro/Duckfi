import { z } from "zod";

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
  NEXT_PUBLIC_APP_ENV: z.enum(["local", "qa", "prod"]),
  // Enlace de iCloud del Atajo ya armado (docs/atajo-compartido.md). Vacío = aún no publicado.
  NEXT_PUBLIC_SHORTCUT_URL: z.preprocess(
    (v) => (v === "" ? undefined : v),
    z
      .string()
      .regex(
        /^https:\/\/www\.icloud\.com\/shortcuts\/[A-Za-z0-9]+$/,
        "debe ser un enlace de iCloud de Atajos",
      )
      .optional(),
  ),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

export function parsePublicEnv(source: Record<string, string | undefined>): PublicEnv {
  const result = publicEnvSchema.safeParse(source);
  if (!result.success) {
    const details = result.error.issues
      .map((i) => `- ${i.path.join(".")}: ${i.message}`)
      .join("\n");
    throw new Error(
      `Variables de entorno públicas inválidas o faltantes (revisa .env.local / .env.example):\n${details}`,
    );
  }
  return result.data;
}

// Acceso explícito a cada process.env.NEXT_PUBLIC_* para que Next los inyecte en el cliente.
export const publicEnv: PublicEnv = parsePublicEnv({
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  NEXT_PUBLIC_APP_ENV: process.env.NEXT_PUBLIC_APP_ENV,
  NEXT_PUBLIC_SHORTCUT_URL: process.env.NEXT_PUBLIC_SHORTCUT_URL,
});
