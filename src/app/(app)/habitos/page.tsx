import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { HabitsMoneyWindow } from "@/components/habits/HabitsMoneyWindow";
import { HabitsTodayWindow } from "@/components/habits/HabitsTodayWindow";
import { getHabitsView } from "@/lib/data/habits-view";
import { todayLocal } from "@/lib/domain/period";
import { ACTION_BUTTON } from "../ajustes/catalog-ui";
import { ScreenHeader } from "../ScreenHeader";
import { StreaksWindow } from "./StreaksWindow";

async function Content() {
  // connection() antes de leer la hora: "hoy" es el de la petición, no el del prerender.
  await connection();
  const today = todayLocal();
  const view = await getHabitsView(today);
  return (
    <>
      <HabitsTodayWindow items={view.checklist} today={today} heat={view.heat} />
      <StreaksWindow rows={view.streaks} />
      <HabitsMoneyWindow rows={view.money} hidden={false} />
      <Link href="/habitos/editar" className={ACTION_BUTTON}>
        EDITAR HÁBITOS
      </Link>
    </>
  );
}

export default function HabitosPage() {
  return (
    <>
      <ScreenHeader title="Hábitos" />
      <Suspense fallback={<p className="text-sm text-(--muted)">Cargando hábitos…</p>}>
        <Content />
      </Suspense>
    </>
  );
}
