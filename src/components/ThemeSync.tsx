"use client";

import { useEffect } from "react";
import { applyTheme, readThemeCookie, writeThemeCookie, type Theme } from "@/lib/prefs";

/**
 * Mantiene la cookie de tema igual al perfil. Cubre el dispositivo nuevo (sin cookie) y el tema
 * cambiado en otro dispositivo: reescribe la cookie y aplica data-theme sin recargar.
 */
export function ThemeSync({ theme }: { theme: Theme }) {
  useEffect(() => {
    if (readThemeCookie() === theme) return;
    writeThemeCookie(theme);
    applyTheme(theme);
  }, [theme]);
  return null;
}
