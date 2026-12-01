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

/** Email único por corrida para que las pruebas se puedan repetir. */
export function uniqueEmail(prefix: string): string {
  return `${prefix}-${randomUUID()}@duckfi.test`;
}

/**
 * Crea un usuario confirmado con la API admin e inicia sesión con la llave
 * publishable: el cliente devuelto actúa como `authenticated` (sujeto a RLS).
 */
export async function createTestUser(
  email: string,
): Promise<{ client: SupabaseClient<Database>; userId: string }> {
  const { apiUrl, publishableKey } = inject("supabase");
  const password = `pw-${randomUUID()}`;
  const { data, error } = await adminClient().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw error;

  const client = createClient<Database>(apiUrl, publishableKey, noSession);
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;
  return { client, userId: data.user.id };
}

/** Borra usuarios de prueba (sus filas caen por `on delete cascade`). */
export async function deleteTestUsers(userIds: string[]): Promise<void> {
  const admin = adminClient();
  for (const id of userIds) {
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) throw error;
  }
}
