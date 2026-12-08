import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ConsistencyWindow } from "@/components/habits/ConsistencyWindow";
import { HabitChecklist, type ChecklistItem } from "@/components/habits/HabitChecklist";
import { HabitsMoneyWindow } from "@/components/habits/HabitsMoneyWindow";
import { EyeButton } from "@/components/ui/EyeButton";
import { Window } from "@/components/ui/Window";
import { getHabitsView } from "@/lib/data/habits-view";
import { isPrivate } from "@/lib/data/prefs";
import { longDateLabel, todayLocal, type LocalDate } from "@/lib/domain/period";
import { ACTION_BUTTON } from "../ajustes/catalog-ui";
import { StreaksWindow } from "./StreaksWindow";

/** Window "hoy · N/M" (HabitosRetro): primary bar with the % done; the title uses the server count. */
function TodayWindow({ items, today }: { items: ChecklistItem[]; today: LocalDate }) {
  const done = items.filter((i) => i.doneToday).length;
  const pct = items.length === 0 ? "—" : `${Math.round((done / items.length) * 100)}%`;
  return (
    <Window title={`hoy · ${done}/${items.length}`} aside={pct} collapsible={false}>
      <div className="-my-3">
        <HabitChecklist items={items} today={today} variant="full" />
      </div>
    </Window>
  );
}

async function Content() {
  // connection() antes de leer la hora: "hoy" es el de la petición, no el del prerender.
  await connection();
  const today = todayLocal();
  const [view, hidden] = await Promise.all([getHabitsView(today), isPrivate()]);
  return (
    <>
      <TodayWindow items={view.checklist} today={today} />
      <ConsistencyWindow cells={view.heat.cells} pct={view.heat.pct} today={today} />
      <StreaksWindow {...view.streaks} />
      <HabitsMoneyWindow rows={view.money} hidden={hidden} />
      {/* Sin mockup: es la única entrada para renombrar, archivar o borrar (docs/design/habitos.md). */}
      <Link href="/habitos/editar" className={ACTION_BUTTON}>
        EDITAR HÁBITOS
      </Link>
    </>
  );
}

async function TodayLine() {
  await connection();
  return <span className="text-[13px] text-(--muted)">{longDateLabel(todayLocal())}</span>;
}

/** El ojo depende de la cookie de la sesión: se lee por petición (como HeaderActions). */
async function Eye() {
  return <EyeButton hidden={await isPrivate()} />;
}

export default function HabitosPage() {
  return (
    // gap 12px entre el encabezado y las ventanas, como el mockup (main usa 20px).
    <div className="flex flex-col gap-3">
      <header className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h1 className="text-[26px] leading-tight font-bold">Hábitos</h1>
          <Suspense
            fallback={
              <span aria-hidden="true" className="text-[13px]">
                &nbsp;
              </span>
            }
          >
            <TodayLine />
          </Suspense>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Suspense fallback={<span aria-hidden="true" className="size-11 shrink-0" />}>
            <Eye />
          </Suspense>
          <Link
            href="/habitos/editar?nuevo=1"
            aria-label="Nuevo hábito"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-(--line) bg-(--accent) text-[22px] leading-none font-bold text-(--on-accent)"
          >
            <span aria-hidden="true">+</span>
          </Link>
        </div>
      </header>
      <Suspense fallback={<p className="text-sm text-(--muted)">Cargando hábitos…</p>}>
        <Content />
      </Suspense>
    </div>
  );
}
