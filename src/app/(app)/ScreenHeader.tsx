import type { ReactNode } from "react";
import { IconButton } from "@/components/ui/IconButton";
import { GearIcon } from "@/components/ui/NavIcons";

export interface ScreenHeaderProps {
  title: string;
  /** Botón cuadrado "‹" a la izquierda del título. */
  back?: { href: string; label: string };
  /** Botones extra a la derecha, después del engrane (ojo y tema, en ese orden). */
  actions?: ReactNode;
}

/** Encabezado de pantalla (mockups): h1 de 26 px; a la derecha el engrane de Ajustes y las acciones. */
export function ScreenHeader({ title, back, actions }: ScreenHeaderProps) {
  return (
    <header className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-2.5">
        {back && (
          <IconButton label={back.label} shape="square" href={back.href}>
            <span aria-hidden="true" className="text-xl leading-none font-bold">
              ‹
            </span>
          </IconButton>
        )}
        <h1 className="text-[26px] leading-tight font-bold">{title}</h1>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <IconButton label="Ajustes" shape="round" href="/ajustes">
          <GearIcon />
        </IconButton>
        {actions}
      </div>
    </header>
  );
}
