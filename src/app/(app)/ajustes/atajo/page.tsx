import { Suspense } from "react";
import { Window } from "@/components/ui/Window";
import { publicEnv } from "@/lib/env";
import { getActiveTokenStatus } from "@/lib/data/token-status";
import { SettingsHeader } from "../SettingsHeader";
import { TokenPanel } from "./TokenPanel";

const dateFormat = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Mexico_City",
});

function formatWhen(iso: string): string {
  return dateFormat.format(new Date(iso));
}

const STEPS = [
  "Atajos › + › Pedir entrada: «¿Cuánto gastaste?», tipo Número.",
  "Elegir de la lista: tus rubros (el nombre debe coincidir con Duckfi).",
  "Texto: genera un UUID (Obtener UUID) para idempotency_key.",
  "Obtener contenido de URL: método POST, cuerpo JSON con amount, category e idempotency_key; encabezado Authorization: Bearer <tu token>.",
  "Mostrar notificación con el resultado.",
  "Ajustes › Botón de Acción › Atajo: elige este Atajo.",
];

async function TokenWindow() {
  const status = await getActiveTokenStatus();
  return (
    <Window title="atajo_ios.lnk">
      <div className="flex flex-col gap-3">
        <p className="text-sm font-semibold">
          {status ? `Activo · creado ${formatWhen(status.createdAt)}` : "Sin token activo"}
        </p>
        {status && (
          <p className="text-xs text-(--muted)">
            {status.lastUsedAt
              ? `Último uso: ${formatWhen(status.lastUsedAt)}`
              : "Último uso: nunca"}
          </p>
        )}
        <TokenPanel hasActive={status !== null} />
      </div>
    </Window>
  );
}

export default function AtajoPage() {
  const endpoint = `${publicEnv.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/capture`;
  return (
    <>
      <SettingsHeader title="Atajo de iOS" backHref="/ajustes" backLabel="Volver a Ajustes" />
      <div className="flex flex-col gap-3">
        <Suspense
          fallback={
            <Window title="atajo_ios.lnk">
              <p className="text-sm text-(--muted)">Cargando…</p>
            </Window>
          }
        >
          <TokenWindow />
        </Suspense>
        <Window title="endpoint.url" variant="secondary">
          <p className="text-xs text-(--muted)">URL para «Obtener contenido de URL» (POST):</p>
          <code className="mt-1 block border-2 border-(--line) bg-(--bg) px-3 py-2 font-mono text-xs break-all select-all">
            {endpoint}
          </code>
        </Window>
        <Window title="guia_atajo.txt" variant="secondary">
          <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm">
            {STEPS.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <p className="mt-3 text-xs text-(--muted)">
            Si falla: 401, el token es inválido o se regeneró; 422, revisa monto y rubro; 429,
            espera un minuto. Guía completa en{" "}
            <span className="font-mono">docs/guia-atajo-ios.md</span>.
          </p>
        </Window>
      </div>
    </>
  );
}
