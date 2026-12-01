"use client";

import { useState, useTransition } from "react";
import { setTheme } from "@/app/prefs-actions";
import { Segmented } from "@/components/ui/Segmented";
import { Toggle } from "@/components/ui/Toggle";
import { Window } from "@/components/ui/Window";
import type { ActionResult } from "@/lib/action-result";
import { switchTheme, type Theme } from "@/lib/prefs";
import { updatePreferences } from "./actions";
import { FormError } from "./catalog-ui";

const SAVE_ERROR = "No se pudo guardar. Intenta de nuevo.";

type DefaultPeriod = "quincena" | "mes";

const THEME_OPTIONS: { value: Theme; label: string }[] = [
  { value: "light", label: "CLARO" },
  { value: "dark", label: "OSCURO" },
  { value: "auto", label: "AUTO" },
];
const PERIOD_OPTIONS: { value: DefaultPeriod; label: string }[] = [
  { value: "quincena", label: "QUINCENA" },
  { value: "mes", label: "MES" },
];

export function AppearanceSettings({
  theme: initialTheme,
  defaultPeriod: initialPeriod,
  privateOnOpen: initialPrivate,
}: {
  theme: Theme;
  defaultPeriod: DefaultPeriod;
  privateOnOpen: boolean;
}) {
  const [theme, setThemeState] = useState(initialTheme);
  const [period, setPeriod] = useState(initialPeriod);
  const [hidden, setHidden] = useState(initialPrivate);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  /** Aplica de inmediato; si el servidor falla, revierte y avisa. */
  function save(run: () => Promise<ActionResult>, revert: () => void) {
    setError(null);
    startTransition(async () => {
      try {
        const result = await run();
        if (!result.ok) {
          revert();
          setError(result.error);
        }
      } catch {
        revert();
        setError(SAVE_ERROR);
      }
    });
  }

  function pickTheme(next: Theme) {
    const previous = theme;
    setThemeState(next);
    switchTheme(next);
    save(
      () => setTheme(next),
      () => {
        setThemeState(previous);
        switchTheme(previous);
      },
    );
  }

  function pickPeriod(next: DefaultPeriod) {
    const previous = period;
    setPeriod(next);
    save(
      () => updatePreferences({ defaultPeriod: next }),
      () => setPeriod(previous),
    );
  }

  function pickPrivate(next: boolean) {
    const previous = hidden;
    setHidden(next);
    save(
      () => updatePreferences({ privateOnOpen: next }),
      () => setHidden(previous),
    );
  }

  return (
    <Window title="apariencia.cfg" variant="secondary">
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold">Tema</span>
          <Segmented name="Tema" options={THEME_OPTIONS} value={theme} onChange={pickTheme} />
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold">Periodo por defecto</span>
          <Segmented
            name="Periodo por defecto"
            options={PERIOD_OPTIONS}
            value={period}
            onChange={pickPeriod}
          />
        </div>
        <Toggle
          checked={hidden}
          onChange={pickPrivate}
          label="Modo privado al abrir"
          description="Montos ocultos cada vez que entras"
        />
        <FormError message={error} />
      </div>
    </Window>
  );
}
