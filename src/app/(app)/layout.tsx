import { Suspense } from "react";
import { ThemeSync } from "@/components/ThemeSync";
import { GlassNav, type GlassNavItem } from "@/components/ui/GlassNav";
import { getProfile } from "@/lib/data/catalog";
import { requireOnboarded } from "@/lib/data/onboarding";
import { parseTheme } from "@/lib/prefs";

// /nuevo es de pantalla completa y vive fuera de este grupo, así que no muestra el nav.
const NAV_ITEMS: GlassNavItem[] = [
  { href: "/", label: "Inicio" },
  { href: "/movimientos", label: "Movs" },
  { href: "/habitos", label: "Hábitos" },
  { href: "/metas", label: "Metas" },
];
const FAB: GlassNavItem = { href: "/nuevo", label: "Nuevo movimiento" };

/** Cuenta nueva sin bienvenida: la manda a /bienvenida (en streaming, redirect navega en el cliente). */
async function OnboardingGuard() {
  await requireOnboarded();
  return null;
}

/** Tema del perfil (por petición): ThemeSync alinea la cookie del dispositivo con él. */
async function ProfileThemeSync() {
  const theme = await getProfile().then(
    (profile) => parseTheme(profile.theme),
    () => null,
  );
  return theme ? <ThemeSync theme={theme} /> : null;
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      {/* pt deja libre la insignia de ambiente (fija arriba a la derecha); pb libra el nav:
          48 + 12 de la píldora + 34 de margen (o el safe area) + aire. */}
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 pt-[calc(env(safe-area-inset-top)+2.25rem)] pb-[calc(max(env(safe-area-inset-bottom),34px)+6rem)]">
        {children}
      </main>
      <GlassNav items={NAV_ITEMS} fab={FAB} />
      <Suspense fallback={null}>
        <OnboardingGuard />
        <ProfileThemeSync />
      </Suspense>
    </>
  );
}
