import { Suspense } from "react";
import { Window } from "@/components/ui/Window";
import { publicEnv } from "@/lib/env";
import { getActiveTokenStatus } from "@/lib/data/token-status";
import { SettingsHeader } from "../SettingsHeader";
import { ShortcutGuide } from "./ShortcutGuide";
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
        <ShortcutGuide shortcutUrl={publicEnv.NEXT_PUBLIC_SHORTCUT_URL} endpoint={endpoint} />
      </div>
    </>
  );
}
