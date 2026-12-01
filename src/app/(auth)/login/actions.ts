"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { lockedMessage, remainingAttemptsMessage } from "@/lib/domain/login-lock";
import { createServerSupabase } from "@/lib/supabase/server";

export type SignInState = { error: string | null; lockedUntil: string | null; email?: string };

const credentialsSchema = z.object({
  email: z.email(),
  password: z.string().min(1).max(200),
});

const GENERIC_ERROR = "Correo o contraseña incorrectos";

function locked(until: string, email: string): SignInState {
  return { error: lockedMessage(new Date(until)), lockedUntil: until, email };
}

export async function signIn(_prev: SignInState, formData: FormData): Promise<SignInState> {
  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) {
    const raw = formData.get("email");
    return { error: GENERIC_ERROR, lockedUntil: null, email: typeof raw === "string" ? raw : "" };
  }
  const { email, password } = parsed.data;

  const supabase = await createServerSupabase();

  // Bloqueado: no se llama a Auth (no se revela si el correo existe).
  const { data: lockedBefore } = await supabase.rpc("login_locked_until", { p_email: email });
  if (lockedBefore) return locked(lockedBefore, email);

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    await supabase.rpc("record_login_failure", { p_email: email });
    const { data: lockedNow } = await supabase.rpc("login_locked_until", { p_email: email });
    if (lockedNow) return locked(lockedNow, email);
    const { data: failures } = await supabase.rpc("login_failures_count", { p_email: email });
    return { error: remainingAttemptsMessage(failures ?? 1), lockedUntil: null, email };
  }

  await supabase.rpc("clear_login_failures");
  redirect("/");
}

export async function signOut(): Promise<void> {
  const supabase = await createServerSupabase();
  await supabase.auth.signOut();
  redirect("/login");
}
