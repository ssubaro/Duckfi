"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { lockedMessage, remainingAttemptsMessage } from "@/lib/domain/login-lock";
import { PRIVACY_COOKIE, THEME_COOKIE, THEME_COOKIE_OPTIONS, parseTheme } from "@/lib/prefs";
import { createServerSupabase } from "@/lib/supabase/server";

export type SignInState = { error: string | null; lockedUntil: string | null; email?: string };

const credentialsSchema = z.object({
  email: z.email(),
  password: z.string().min(1).max(200),
});

const UNAVAILABLE_ERROR = "No se pudo iniciar sesión. Intenta de nuevo en un momento.";

const GENERIC_ERROR = "Correo o contraseña incorrectos";

function unavailable(email: string): SignInState {
  return { error: UNAVAILABLE_ERROR, lockedUntil: null, email };
}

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
  // Si la guarda falla, no se llama a Auth (falla cerrado).
  const { data: lockedBefore, error: lockError } = await supabase.rpc("login_locked_until", {
    p_email: email,
  });
  if (lockError) return unavailable(email);
  if (lockedBefore) return locked(lockedBefore, email);

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    // Solo una contraseña incorrecta cuenta como intento; otros errores de Auth (rate limit,
    // red, correo sin confirmar) no deben acercar al bloqueo.
    if (error.code !== "invalid_credentials") return unavailable(email);
    const { error: recordError } = await supabase.rpc("record_login_failure", { p_email: email });
    if (recordError) return unavailable(email);
    const { data: lockedNow, error: lockedNowError } = await supabase.rpc("login_locked_until", {
      p_email: email,
    });
    if (lockedNowError) return unavailable(email);
    if (lockedNow) return locked(lockedNow, email);
    const { data: failures, error: countError } = await supabase.rpc("login_failures_count", {
      p_email: email,
    });
    if (countError || failures === null) return unavailable(email);
    return { error: remainingAttemptsMessage(failures), lockedUntil: null, email };
  }

  await supabase.rpc("clear_login_failures");

  // Tema antes del primer pintado de /: la cookie sale del perfil. El modo privado vuelve a
  // `private_on_open` en cada inicio de sesión. Si el perfil no se lee, ThemeSync lo corrige.
  const cookieStore = await cookies();
  cookieStore.delete(PRIVACY_COOKIE);
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("theme")
    .single();
  if (!profileError && profile) {
    cookieStore.set(THEME_COOKIE, parseTheme(profile.theme), THEME_COOKIE_OPTIONS);
  }
  redirect("/");
}

export async function signOut(): Promise<void> {
  const supabase = await createServerSupabase();
  // scope local: cierra solo esta sesión; la global revocaría también la del iPhone y otras.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
