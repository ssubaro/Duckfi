import Link from "next/link";
import { BudgetStackBar, type BudgetStackSegment } from "@/components/budgets/BudgetStackBar";

export interface MetasHeroProps {
  source: "categories" | "profile" | "none";
  /** Budget − spent of the period, formatted (masked in private mode). */
  leftLabel: string;
  totalLabel: string;
  usedPct: number;
  negative: boolean;
  daysLeft: number;
  segments: readonly BudgetStackSegment[];
}

const days = (n: number) => `${n} ${n === 1 ? "día restante" : "días restantes"}`;

/**
 * Hero of /metas (MetasRetro): "Te quedan" in DotGothic16 44px, "de {total} · N días
 * restantes", the used % at 28px on the right and the stacked bar by category below.
 * With no budget at all it links to the budgets editor instead.
 */
export function MetasHero(props: MetasHeroProps) {
  const none = props.source === "none";
  return (
    <div data-testid="metas-hero" className="flex flex-col gap-2 px-0.5 pt-0.5">
      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-[13px] font-semibold">Te quedan</span>
          {none ? (
            <Link
              href="/metas/presupuestos"
              className="inline-flex min-h-11 items-center self-start text-[15px] font-bold text-(--accent) underline underline-offset-4"
            >
              Define tus presupuestos
            </Link>
          ) : (
            <span
              className={`font-pixel text-[44px] leading-none ${props.negative ? "text-(--warn)" : "text-(--accent)"}`}
            >
              {props.leftLabel}
            </span>
          )}
          <span className="text-xs text-(--muted)">
            {none ? days(props.daysLeft) : `de ${props.totalLabel} · ${days(props.daysLeft)}`}
          </span>
        </div>
        {!none && <span className="font-pixel text-[28px] leading-none">{props.usedPct}%</span>}
      </div>
      {!none && <BudgetStackBar segments={props.segments} usedPct={props.usedPct} />}
    </div>
  );
}
