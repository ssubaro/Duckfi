import { Suspense } from "react";
import { Window } from "@/components/ui/Window";
import { publicEnv } from "@/lib/env";
import { getActiveTokenStatus } from "@/lib/data/token-status";
import { SettingsHeader } from "../SettingsHeader";
import { SHORTCUT_PREREQ, SHORTCUT_STEPS, SHORTCUT_TROUBLESHOOTING } from "./guide";
import { TokenPanel } from "./TokenPanel";

const dateFormat = new Intl.DateTimeFormat("es-MX", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "America/Mexico_City",
});

function formatWhen(iso: string): string {
  return dateFormat.format(new Date(iso));
}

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
          <p className="mb-2 text-sm">{SHORTCUT_PREREQ}</p>
          <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm">
            {SHORTCUT_STEPS.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </Window>
        <Window title="si_falla.txt" variant="secondary">
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm">
            {SHORTCUT_TROUBLESHOOTING.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ul>
        </Window>
      </div>
    </>
  );
}
