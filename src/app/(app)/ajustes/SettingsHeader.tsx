import { IconButton } from "@/components/ui/IconButton";

/** Encabezado de Ajustes (mockup): botón cuadrado "‹" de 44 px + h1 de 26 px. */
export function SettingsHeader({
  title,
  backHref = "/",
  backLabel = "Volver a Inicio",
}: {
  title: string;
  backHref?: string;
  backLabel?: string;
}) {
  return (
    <header className="flex items-center gap-2.5">
      <IconButton label={backLabel} shape="square" href={backHref}>
        <span aria-hidden="true" className="text-xl leading-none font-bold">
          ‹
        </span>
      </IconButton>
      <h1 className="text-[26px] leading-tight font-bold">{title}</h1>
    </header>
  );
}
