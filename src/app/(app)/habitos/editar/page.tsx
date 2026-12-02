import { Suspense } from "react";
import { listCategories } from "@/lib/data/catalog";
import { listHabits } from "@/lib/data/habits";
import { SettingsHeader } from "../../ajustes/SettingsHeader";
import { HabitsEditor } from "./HabitsEditor";

async function Editor() {
  const [habits, categories] = await Promise.all([
    listHabits({ includeInactive: true }),
    listCategories({ includeArchived: true }),
  ]);
  return <HabitsEditor habits={habits} categories={categories} />;
}

export default function EditarHabitosPage() {
  return (
    <>
      <SettingsHeader title="Editar hábitos" backHref="/habitos" backLabel="Volver a Hábitos" />
      <Suspense fallback={<p className="text-sm text-(--muted)">Cargando hábitos…</p>}>
        <Editor />
      </Suspense>
    </>
  );
}
