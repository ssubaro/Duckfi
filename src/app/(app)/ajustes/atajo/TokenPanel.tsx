"use client";

import { useState, useTransition } from "react";
import { regenerateCaptureToken } from "../actions";
import { ACTION_BUTTON, FormError, PRIMARY_BUTTON } from "../catalog-ui";

export function TokenPanel({ hasActive }: { hasActive: boolean }) {
  const [token, setToken] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();

  function generate() {
    setError(null);
    startTransition(async () => {
      const result = await regenerateCaptureToken();
      setConfirming(false);
      if (result.ok) {
        setToken(result.token);
        setCopied(false);
      } else {
        setError(result.error);
      }
    });
  }

  async function copy() {
    if (!token) return;
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
    } catch {
      setError("No se pudo copiar. Selecciona el token y cópialo a mano.");
    }
  }

  return (
    <div className="flex flex-col gap-3">
      {token && (
        <div className="flex flex-col gap-2" role="status">
          <code
            data-testid="capture-token"
            className="block border-2 border-(--line) bg-(--bg) px-3 py-2 font-mono text-xs break-all select-all"
          >
            {token}
          </code>
          <p className="text-xs font-semibold text-(--warn)">
            Guárdalo en el Atajo ahora; no se vuelve a mostrar.
          </p>
          <button type="button" onClick={copy} className={ACTION_BUTTON}>
            {copied ? "Copiado" : "Copiar"}
          </button>
        </div>
      )}
      {confirming ? (
        <div className="flex flex-col gap-2">
          <p className="text-sm">
            {hasActive || token
              ? "Se revoca el token actual: el Atajo dejará de funcionar hasta que pegues el nuevo."
              : "Se creará un token para el Atajo."}
          </p>
          <div className="flex gap-2">
            <button type="button" disabled={pending} onClick={generate} className={PRIMARY_BUTTON}>
              {pending ? "Generando…" : "Confirmar"}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => setConfirming(false)}
              className={ACTION_BUTTON}
            >
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirming(true)} className={PRIMARY_BUTTON}>
          Generar token nuevo
        </button>
      )}
      <FormError message={error} />
    </div>
  );
}
