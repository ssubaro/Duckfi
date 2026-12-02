import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { HabitsMoneyWindow } from "@/components/habits/HabitsMoneyWindow";
import { HabitsTodayWindow } from "@/components/habits/HabitsTodayWindow";
import { getHabitsView } from "@/lib/data/habits-view";
import { isPrivate } from "@/lib/data/prefs";
import { todayLocal } from "@/lib/domain/period";
import { ACTION_BUTTON } from "../ajustes/catalog-ui";
import { HeaderActions } from "../HeaderActions";
import { ScreenHeader } from "../ScreenHeader";
import { StreaksWindow } from "./StreaksWindow";

async function Content() {
  // connection() antes de leer la hora: "hoy" es el de la petición, no el del prerender.
  await connection();
  const today = todayLocal();
  const [view, hidden] = await Promise.all([getHabitsView(today), isPrivate()]);
  return (
    <>
      <HabitsTodayWindow items={view.checklist} today={today} heat={view.heat} />
      <StreaksWindow rows={view.streaks} />
      <HabitsMoneyWindow rows={view.money} hidden={hidden} />
      <Link href="/habitos/editar" className={ACTION_BUTTON}>
        EDITAR HÁBITOS
      </Link>
    </>
  );
}

export default function HabitosPage() {
  return (
    <>
      <ScreenHeader title="Hábitos" actions={<HeaderActions />} />
      <Suspense fallback={<p className="text-sm text-(--muted)">Cargando hábitos…</p>}>
        <Content />
      </Suspense>
    </>
  );
}
