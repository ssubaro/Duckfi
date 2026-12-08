"use client";

import { useState } from "react";
import { Window } from "@/components/ui/Window";
import { ACTION_BUTTON, FormError, PRIMARY_BUTTON } from "../catalog-ui";
import {
  SHORTCUT_PREREQ,
  SHORTCUT_QUICK_HELP,
  SHORTCUT_QUICK_STEPS,
  SHORTCUT_STEPS,
  SHORTCUT_TROUBLESHOOTING,
} from "./guide";

function CopyAddress({ endpoint }: { endpoint: string }) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function copy() {
    setError(null);
    try {
      await navigator.clipboard.writeText(endpoint);
      setCopied(true);
    } catch {
      setError("No se pudo copiar. Mantén presionada la dirección y cópiala a mano.");
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-(--muted)">Dirección de tu Duckfi:</p>
      <code className="block border-2 border-(--line) bg-(--bg) px-3 py-2 font-mono text-xs break-all select-all">
        {endpoint}
      </code>
      <button type="button" onClick={copy} className={ACTION_BUTTON}>
        {copied ? "Dirección copiada" : "Copiar dirección"}
      </button>
      <FormError message={error} />
    </div>
  );
}

export function ShortcutGuide({
  shortcutUrl,
  endpoint,
}: {
  /** Enlace de iCloud del Atajo ya armado; sin él, solo queda la configuración manual. */
  shortcutUrl?: string;
  endpoint: string;
}) {
  return (
    <>
      <Window title="configurar.txt" variant="secondary">
        <div className="flex flex-col gap-3">
          <ol
            aria-label="Pasos para configurar el Atajo"
            className="flex list-decimal flex-col gap-1.5 pl-5 text-sm"
          >
            {SHORTCUT_QUICK_STEPS.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          {shortcutUrl ? (
            <a href={shortcutUrl} className={PRIMARY_BUTTON}>
              Abrir el Atajo
            </a>
          ) : (
            <p role="status" className="text-sm font-semibold text-(--warn)">
              El Atajo listo todavía no está disponible. Mientras tanto, usa la configuración
              manual.
            </p>
          )}
          <CopyAddress endpoint={endpoint} />
        </div>
      </Window>

      <Window title="si_falla.txt" variant="secondary">
        <p className="mb-2 text-sm">
          El Atajo te avisa con un mensaje. Qué hacer según lo que diga:
        </p>
        <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm">
          {SHORTCUT_QUICK_HELP.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </Window>

      <details className="group border-2 border-(--line) bg-(--surface)">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 font-mono text-xs font-bold uppercase [&::-webkit-details-marker]:hidden">
          <span>Configuración manual</span>
          <span aria-hidden="true" className="text-base transition-transform group-open:rotate-90">
            ▸
          </span>
        </summary>
        <div className="flex flex-col gap-3 border-t-2 border-(--line) px-3 py-3">
          <p className="text-sm">
            Para armar el Atajo tú mismo, paso a paso (por ejemplo, si quieres elegir la cuenta en
            cada gasto).
          </p>
          <p className="text-sm">{SHORTCUT_PREREQ}</p>
          <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm">
            {SHORTCUT_STEPS.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <p className="text-sm font-semibold">Si falla (códigos de error):</p>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm">
            {SHORTCUT_TROUBLESHOOTING.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </div>
      </details>
    </>
  );
}
