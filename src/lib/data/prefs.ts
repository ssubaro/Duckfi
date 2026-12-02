import { cookies } from "next/headers";
import { connection } from "next/server";
import { PRIVACY_COOKIE } from "@/lib/prefs";
import { getProfile } from "./catalog";

/** Modo privado: manda la cookie de la sesión (el ojo); si no existe, `private_on_open`. */
export async function isPrivate(): Promise<boolean> {
  await connection();
  const value = (await cookies()).get(PRIVACY_COOKIE)?.value;
  if (value === "1") return true;
  if (value === "0") return false;
  return (await getProfile()).private_on_open;
}
