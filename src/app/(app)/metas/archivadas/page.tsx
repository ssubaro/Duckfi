import Link from "next/link";
import { Suspense } from "react";
import { Window } from "@/components/ui/Window";
import { listGoals } from "@/lib/data/goals";
import { monthLabel } from "@/lib/domain/dashboard";
import { SettingsHeader } from "../../ajustes/SettingsHeader";

async function ArchivedGoals() {
  const goals = (await listGoals({ includeArchived: true })).filter((g) => g.archived);
  return (
    <Window title="archivadas.cfg" variant="secondary" collapsible={false}>
      {goals.length === 0 ? (
        <p className="text-sm text-(--muted)">No tienes metas archivadas.</p>
      ) : (
        <ul className="-my-3">
          {goals.map((g) => (
            <li key={g.id} className="border-b border-(--grid) last:border-b-0">
              <Link
                href={`/metas/${g.id}`}
                className="flex min-h-11 items-center justify-between gap-3 py-1 text-sm font-semibold"
              >
                <span className="min-w-0 truncate">{g.name}</span>
                <span className="shrink-0 font-mono text-[11px] text-(--muted)">
                  META {monthLabel(g.targetDate)} {g.targetDate.slice(0, 4)} ›
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Window>
  );
}

export default function MetasArchivadasPage() {
  return (
    <>
      <SettingsHeader title="Metas archivadas" backHref="/metas" backLabel="Volver a Metas" />
      <Suspense fallback={<p className="text-sm text-(--muted)">Cargando metas…</p>}>
        <ArchivedGoals />
      </Suspense>
    </>
  );
}
