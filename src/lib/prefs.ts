// Cookies de preferencias (modo privado y tema). Sin imports de servidor: lo usan también
// los componentes cliente (ThemeSync, ThemeButton) y el script inline de ThemeScript.

/** Modo privado de la sesión: "1" oculta montos, "0" los muestra. Cookie de sesión, httpOnly. */
export const PRIVACY_COOKIE = "duckfi_private";
/** Tema global (light/dark/auto). Un año y sin httpOnly: el script del <head> la lee. */
export const THEME_COOKIE = "duckfi_theme";

export const THEMES = ["light", "dark", "auto"] as const;
export type Theme = (typeof THEMES)[number];
export type EffectiveTheme = "light" | "dark";

export const THEME_COLORS: Record<EffectiveTheme, string> = {
  light: "#EFEEE9",
  dark: "#0E1D57",
};

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export const PRIVACY_COOKIE_OPTIONS = {
  path: "/",
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
} as const;

export const THEME_COOKIE_OPTIONS = {
  path: "/",
  maxAge: ONE_YEAR_SECONDS,
  httpOnly: false,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
} as const;

export function parseTheme(value: unknown): Theme {
  return THEMES.find((t) => t === value) ?? "auto";
}

/** Lee la cookie de tema en el cliente; null si no existe o no es válida. */
export function readThemeCookie(): Theme | null {
  const match = new RegExp(`(?:^|; )${THEME_COOKIE}=([^;]*)`).exec(document.cookie);
  const value = match?.[1];
  return THEMES.find((t) => t === value) ?? null;
}

export function writeThemeCookie(theme: Theme): void {
  const secure = location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax${secure}`;
}

/**
 * Aplica el tema al documento: data-theme y una sola <meta name="theme-color"> si es explícito;
 * en auto quita data-theme y deja las dos metas por prefers-color-scheme (como el viewport).
 */
export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  document.head.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.remove());
  const addMeta = (color: string, media?: string) => {
    const meta = document.createElement("meta");
    meta.name = "theme-color";
    meta.content = color;
    if (media) meta.setAttribute("media", media);
    document.head.appendChild(meta);
  };
  if (theme === "auto") {
    delete root.dataset.theme;
    addMeta(THEME_COLORS.light, "(prefers-color-scheme: light)");
    addMeta(THEME_COLORS.dark, "(prefers-color-scheme: dark)");
    return;
  }
  root.dataset.theme = theme;
  addMeta(THEME_COLORS[theme]);
}

/** Cambio de tema inmediato en el cliente: cookie + documento (AUTO quita data-theme). */
export function switchTheme(theme: Theme): void {
  writeThemeCookie(theme);
  applyTheme(theme);
}
