import { DuckMark } from "@/components/ui/DuckMark";
import { IconButton } from "@/components/ui/IconButton";
import { GearIcon } from "@/components/ui/NavIcons";

/** Encabezado de pantalla (mockups): pato + h1 de 26 px y el engrane de Ajustes a la derecha. */
export function ScreenHeader({ title }: { title: string }) {
  return (
    <header className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <DuckMark size="icon" className="h-auto w-10" />
        <h1 className="text-[26px] leading-tight font-bold">{title}</h1>
      </div>
      <IconButton label="Ajustes" shape="round" href="/ajustes">
        <GearIcon />
      </IconButton>
    </header>
  );
}
