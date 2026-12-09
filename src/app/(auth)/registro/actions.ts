"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { PRIVACY_COOKIE } from "@/lib/prefs";
import { createServerSupabase } from "@/lib/supabase/server";
import { signupSchema } from "@/lib/validation/signup";

export type SignUpState = {
  error: string | null;
  /** Lo que se reescribe en el formulario tras un error (nunca la contraseña). */
  values?: { displayName: string; email: string; inviteCode: string };
};

const INVALID_CODE = "El código de invitación no es válido";
const UNAVAILABLE = "No se pudo crear la cuenta. Intenta de nuevo en un momento.";

function authErrorMessage(error: { message?: string; code?: string }): string {
  if (error.message?.includes(INVALID_CODE)) return INVALID_CODE;
  if (error.code === "user_already_exists" || error.code === "email_exists") {
    return "Ese correo ya tiene cuenta. Entra con tu contraseña.";
  }
  if (error.code === "weak_password") return "Elige una contraseña más segura.";
  return UNAVAILABLE;
}

function text(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v : "";
}

export async function signUp(_prev: SignUpState, formData: FormData): Promise<SignUpState> {
  const values = {
    displayName: text(formData, "displayName"),
    email: text(formData, "email"),
    inviteCode: text(formData, "inviteCode"),
  };
  const parsed = signupSchema.safeParse({
    ...values,
    password: formData.get("password") ?? undefined,
    privacy: formData.get("privacy") ?? undefined,
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? UNAVAILABLE, values };
  }
  const { displayName, email, password, inviteCode } = parsed.data;

  const supabase = await createServerSupabase();
  // El código lo valida la BD (hook before_user_created): Next.js nunca usa la llave secreta.
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: displayName, invite_code: inviteCode } },
  });
  if (error) return { error: authErrorMessage(error), values };

  // Igual que al entrar: el modo privado parte de `private_on_open`.
  (await cookies()).delete(PRIVACY_COOKIE);
  redirect("/bienvenida");
}
