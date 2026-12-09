import { redirect } from "next/navigation";
import { getProfile } from "@/lib/data/catalog";

/** Pantallas de la app: quien no ha terminado la bienvenida va a /bienvenida. */
export async function requireOnboarded(): Promise<void> {
  const profile = await getProfile();
  if (profile.onboarded_at === null) redirect("/bienvenida");
}

/** /bienvenida: quien ya la terminó (o la saltó) vuelve a Inicio. No hay "volver a verla". */
export async function redirectIfOnboarded(): Promise<void> {
  const profile = await getProfile();
  if (profile.onboarded_at !== null) redirect("/");
}
