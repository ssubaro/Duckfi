import { IconButton } from "@/components/ui/IconButton";
import { GearIcon } from "@/components/ui/NavIcons";

/** Encabezado de pantalla (mockups): h1 de 26 px y el engrane de Ajustes a la derecha. */
export function ScreenHeader({ title }: { title: string }) {
  return (
    <header className="flex items-center justify-between gap-3">
      <h1 className="text-[26px] leading-tight font-bold">{title}</h1>
      <IconButton label="Ajustes" shape="round" href="/ajustes">
        <GearIcon />
      </IconButton>
    </header>
  );
}
