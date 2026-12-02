import { Suspense } from "react";
import { listCategories } from "@/lib/data/catalog";
import { listHabits } from "@/lib/data/habits";
import { SettingsHeader } from "../../ajustes/SettingsHeader";
import { HabitsEditor } from "./HabitsEditor";

async function Editor({
  searchParams,
}: {
  searchParams: PageProps<"/habitos/editar">["searchParams"];
}) {
  const [params, habits, categories] = await Promise.all([
    searchParams,
    listHabits({ includeInactive: true }),
    listCategories({ includeArchived: true }),
  ]);
  // "+" del encabezado de /habitos: llega con ?nuevo=1 y abre el formulario de alta.
  return <HabitsEditor habits={habits} categories={categories} startNew={params.nuevo === "1"} />;
}

export default function EditarHabitosPage(props: PageProps<"/habitos/editar">) {
  return (
    <>
      <SettingsHeader title="Editar hábitos" backHref="/habitos" backLabel="Volver a Hábitos" />
      <Suspense fallback={<p className="text-sm text-(--muted)">Cargando hábitos…</p>}>
        <Editor searchParams={props.searchParams} />
      </Suspense>
    </>
  );
}
