"use client";

import { useSyncExternalStore, useTransition } from "react";
import { setTheme } from "@/app/prefs-actions";
import { applyTheme, writeThemeCookie, type EffectiveTheme } from "@/lib/prefs";
import { IconButton } from "./IconButton";
import { MoonIcon, SunIcon } from "./NavIcons";

const DARK_QUERY = "(prefers-color-scheme: dark)";

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  const media = window.matchMedia(DARK_QUERY);
  media.addEventListener("change", onChange);
  return () => {
    observer.disconnect();
    media.removeEventListener("change", onChange);
  };
}

/** Tema efectivo: data-theme si es explícito; en auto, lo que diga el sistema. */
function readEffective(): EffectiveTheme {
  const explicit = document.documentElement.dataset.theme;
  if (explicit === "dark" || explicit === "light") return explicit;
  return window.matchMedia(DARK_QUERY).matches ? "dark" : "light";
}

const serverSnapshot = (): EffectiveTheme => "light";

/**
 * Cambia al tema contrario del efectivo, de forma explícita (light/dark). El modo automático
 * solo se elige en Ajustes. `effective` fuerza el valor (pruebas); si no, se lee del documento.
 */
export function ThemeButton({ effective }: { effective?: EffectiveTheme }) {
  const fromDocument = useSyncExternalStore(subscribe, readEffective, serverSnapshot);
  const current = effective ?? fromDocument;
  const next: EffectiveTheme = current === "dark" ? "light" : "dark";
  const [, startTransition] = useTransition();

  function toggle() {
    // Se aplica al instante; la acción guarda el perfil y reescribe la cookie en el servidor.
    writeThemeCookie(next);
    applyTheme(next);
    startTransition(async () => {
      await setTheme(next);
    });
  }

  return (
    <IconButton
      shape="round"
      label={next === "dark" ? "Cambiar a modo oscuro" : "Cambiar a modo claro"}
      onClick={toggle}
    >
      {next === "dark" ? <MoonIcon /> : <SunIcon />}
    </IconButton>
  );
}
