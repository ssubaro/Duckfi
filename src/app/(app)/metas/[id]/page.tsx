import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { Window } from "@/components/ui/Window";
import { listContributions, listGoals } from "@/lib/data/goals";
import { isPrivate } from "@/lib/data/prefs";
import { contributionDateLabel, goalPct } from "@/lib/domain/goals";
import { formatMXN } from "@/lib/domain/money";
import { todayLocal } from "@/lib/domain/period";
import { SettingsHeader } from "../../ajustes/SettingsHeader";
import { updateGoal } from "../actions";
import { ContributionsEditor } from "../ContributionsEditor";
import { GoalForm, GoalStatusActions } from "../GoalForm";

// Primera ruta dinámica dentro de (app): el GlassNav del layout lee usePathname(), que aquí solo
// existe en runtime. La página de una meta puede bloquear (no hay shell estático útil).
export const instant = false;

/** 1000000 → "10000"; 1000050 → "10000.50" (texto del campo, sin símbolo ni separadores). */
function centsToInput(cents: number): string {
  const rest = cents % 100;
  return `${Math.floor(cents / 100)}${rest === 0 ? "" : `.${String(rest).padStart(2, "0")}`}`;
}

async function Goal({ params }: { params: PageProps<"/metas/[id]">["params"] }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  // RLS: una meta ajena no llega, igual que una que no existe.
  const [goals, hidden] = await Promise.all([listGoals({ includeArchived: true }), isPrivate()]);
  const goal = goals.find((g) => g.id === id);
  if (!goal) notFound();
  const contributions = await listContributions({ goalIds: [goal.id] });
  const today = todayLocal();
  const savedCents = contributions
    .filter((c) => c.date <= today)
    .reduce((s, c) => s + c.amountCents, 0);

  return (
    <>
      <SettingsHeader title={goal.name} backHref="/metas" backLabel="Volver a Metas" />
      {goal.archived && (
        <p className="text-sm text-(--muted)">Meta archivada: no sale en metas.exe.</p>
      )}
      <Window
        title="meta.cfg"
        variant="secondary"
        collapsible={false}
        aside={`${goalPct(savedCents, goal.targetCents)}%`}
      >
        <div className="flex flex-col gap-4">
          <GoalForm
            action={updateGoal.bind(null, goal.id)}
            initial={{
              name: goal.name,
              // Modo privado: la meta no viaja al cliente (vacío = conservarla).
              target: hidden ? null : centsToInput(goal.targetCents),
              targetDate: goal.targetDate,
            }}
          />
          <div className="border-t border-(--grid) pt-3">
            <GoalStatusActions id={goal.id} archived={goal.archived} />
          </div>
        </div>
      </Window>
      <ContributionsEditor
        goalId={goal.id}
        today={today}
        totalLabel={formatMXN(savedCents, { hidden })}
        items={contributions.map((c) => ({
          id: c.id,
          dateLabel: contributionDateLabel(c.date),
          amountLabel: formatMXN(c.amountCents, { hidden }),
        }))}
      />
    </>
  );
}

export default function MetaPage(props: PageProps<"/metas/[id]">) {
  return (
    <Suspense fallback={<p className="text-sm text-(--muted)">Cargando meta…</p>}>
      <Goal params={props.params} />
    </Suspense>
  );
}
