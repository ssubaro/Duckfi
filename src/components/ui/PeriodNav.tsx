import Link from "next/link";
import { periodLabel, shiftPeriod, type LocalDate, type Period } from "@/lib/domain/period";

export interface PeriodNavProps {
  period: Period;
  /** Earliest / latest selectable period start. */
  minStart: LocalDate;
  maxStart: LocalDate;
  hrefFor: (p: Period) => string;
}

const ARROW =
  "flex size-9 shrink-0 items-center justify-center border-2 border-(--line) bg-(--surface) text-base font-bold text-(--ink)";

function Arrow({ label, href, glyph }: { label: string; href: string | null; glyph: string }) {
  if (href === null) {
    return (
      <span role="link" aria-disabled="true" aria-label={label} className={`${ARROW} opacity-35`}>
        {glyph}
      </span>
    );
  }
  return (
    <Link href={href} aria-label={label} className={ARROW}>
      {glyph}
    </Link>
  );
}

/** Period arrows (36px, mockup) around the period label; disabled at the limits. */
export function PeriodNav({ period, minStart, maxStart, hrefFor }: PeriodNavProps) {
  const prev = shiftPeriod(period, -1);
  const next = shiftPeriod(period, 1);
  return (
    <div className="flex items-center gap-1">
      <Arrow
        label="Periodo anterior"
        glyph="‹"
        href={prev.start < minStart ? null : hrefFor(prev)}
      />
      <span className="min-w-[92px] text-center text-[13px] font-semibold">
        {periodLabel(period)}
      </span>
      <Arrow
        label="Periodo siguiente"
        glyph="›"
        href={next.start > maxStart ? null : hrefFor(next)}
      />
    </div>
  );
}
