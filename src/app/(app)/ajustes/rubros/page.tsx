import { Suspense } from "react";
import { listCategories } from "@/lib/data/catalog";
import { CategoriesEditor } from "../CategoriesEditor";
import { SettingsHeader } from "../SettingsHeader";

async function Categories() {
  const categories = await listCategories({ includeArchived: true });
  return <CategoriesEditor categories={categories} />;
}

export default function RubrosPage() {
  return (
    <>
      <SettingsHeader title="Rubros" backHref="/ajustes" backLabel="Volver a Ajustes" />
      <Suspense fallback={<p className="text-sm text-(--muted)">Cargando rubros…</p>}>
        <Categories />
      </Suspense>
    </>
  );
}
