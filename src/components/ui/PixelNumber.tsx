import { formatMXN } from "@/lib/domain/money";

export type PixelNumberTone = "default" | "expense" | "up";
export type PixelNumberSize = "hero" | "kpi";

export interface PixelNumberProps {
  cents: number | bigint;
  hidden?: boolean;
  tone?: PixelNumberTone;
  size?: PixelNumberSize;
  className?: string;
}

const toneClass: Record<PixelNumberTone, string> = {
  default: "text-(--ink)",
  expense: "text-(--expense)",
  up: "text-(--up)",
};

const sizeClass: Record<PixelNumberSize, string> = {
  hero: "text-5xl leading-none",
  kpi: "text-2xl leading-tight",
};

/** Big amount in the pixel font. Respects privacy mode (`hidden`). */
export function PixelNumber({
  cents,
  hidden = false,
  tone = "default",
  size = "kpi",
  className,
}: PixelNumberProps) {
  // role="img" makes aria-label valid on the masked amount (a plain span can't be named).
  const a11y = hidden ? ({ role: "img", "aria-label": "Monto oculto" } as const) : {};
  return (
    <span
      data-tone={tone}
      {...a11y}
      className={`font-pixel tabular-nums ${toneClass[tone]} ${sizeClass[size]} ${className ?? ""}`}
    >
      {formatMXN(cents, { hidden })}
    </span>
  );
}
