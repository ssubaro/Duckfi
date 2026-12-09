import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { inject } from "vitest";
import type { Database } from "@/lib/supabase/database.types";

const noSession = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
} as const;

/** Cliente con la llave secreta local (salta RLS). Solo para pruebas. */
export function adminClient(): SupabaseClient<Database> {
  const { apiUrl, secretKey } = inject("supabase");
  return createClient<Database>(apiUrl, secretKey, noSession);
}

/** Código de invitación del seed local (supabase/seeds/e2e.sql). */
export const LOCAL_INVITE_CODE = "DUCKFI-LOCAL";

/** Email único por corrida para que las pruebas se puedan repetir. */
export function uniqueEmail(prefix: string): string {
  return `${prefix}-${randomUUID()}@duckfi.test`;
}

/**
 * Crea un usuario confirmado con la API admin e inicia sesión con la llave
 * publishable: el cliente devuelto actúa como `authenticated` (sujeto a RLS).
 * Manda el código de invitación local (por si el hook de registro también aplica a la API admin)
 * y, salvo `keepDefaults`, borra los datos iniciales del alta (Efectivo, Comida, Otros, Sueldo)
 * para que cada prueba empiece sin cuentas ni rubros, como antes del registro por invitación.
 */
export async function createTestUser(
  email: string,
  opts: { keepDefaults?: boolean } = {},
): Promise<{ client: SupabaseClient<Database>; userId: string }> {
  const { apiUrl, publishableKey } = inject("supabase");
  const password = `pw-${randomUUID()}`;
  const { data, error } = await adminClient().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { invite_code: LOCAL_INVITE_CODE },
  });
  if (error) throw error;
  if (!opts.keepDefaults) await removeDefaults(data.user.id);

  const client = createClient<Database>(apiUrl, publishableKey, noSession);
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;
  return { client, userId: data.user.id };
}

async function removeDefaults(userId: string): Promise<void> {
  const admin = adminClient();
  const steps = [
    () => admin.from("profiles").update({ default_account_id: null }).eq("user_id", userId),
    () => admin.from("accounts").delete().eq("user_id", userId),
    () => admin.from("categories").delete().eq("user_id", userId),
  ];
  for (const step of steps) {
    const { error } = await step();
    if (error) throw error;
  }
}

/** Borra usuarios de prueba (sus filas caen por `on delete cascade`). */
export async function deleteTestUsers(userIds: string[]): Promise<void> {
  const admin = adminClient();
  for (const id of userIds) {
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) throw error;
  }
}
