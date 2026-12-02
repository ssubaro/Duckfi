"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useEffect, useOptimistic, useState } from "react";
import { setHabitLog } from "@/app/(app)/habitos/actions";
import { joinSpanish, streakLabel } from "@/lib/domain/habits";
import { todayLocal, type LocalDate } from "@/lib/domain/period";

export interface ChecklistItem {
  id: string;
  name: string;
  /** Linked categories (archived ones included), with their --cat-N color. */
  categories: { name: string; colorIndex: number }[];
  doneToday: boolean;
  /** Consecutive done days ending yesterday. */
  streakBefore: number;
}

function FlameIcon() {
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      aria-hidden="true"
    >
      <path d="M12 2s5 5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 1-3.5S9 11 11 11c0-4 1-9 1-9Z" />
    </svg>
  );
}

function CheckBox({ done, size }: { done: boolean; size: "compact" | "full" }) {
  const px = size === "full" ? 14 : 12;
  return (
    <span
      className={`flex ${size === "full" ? "size-6" : "size-5"} shrink-0 items-center justify-center border-2 border-(--line)`}
      style={{ background: done ? "var(--accent)" : "transparent" }}
    >
      {done && (
        <svg
          width={px}
          height={px}
          viewBox="0 0 24 24"
          fill="none"
          stroke="var(--on-accent)"
          strokeWidth="4"
          aria-hidden="true"
        >
          <path d="m5 12 5 5 9-10" />
        </svg>
      )}
    </span>
  );
}

/** HabitosRetro row: 58px, 15px name, category chips (or "Sin rubro") and the "Nd" streak. */
function FullRow({ item, onToggle }: { item: ChecklistItem; onToggle: () => void }) {
  const streak = item.streakBefore + (item.doneToday ? 1 : 0);
  const names = item.categories.map((c) => c.name);
  const label = `${item.name}, ${names.length > 0 ? joinSpanish(names) : "sin rubro"}, racha de ${streakLabel(streak)}`;
  const chips =
    item.categories.length > 0
      ? item.categories.map((c) => ({ name: c.name, color: `var(--cat-${c.colorIndex})` }))
      : [{ name: "Sin rubro", color: "var(--grid)" }];
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={item.doneToday}
      aria-label={label}
      onClick={onToggle}
      className="flex min-h-[58px] w-full cursor-pointer items-center gap-3 border-b border-(--grid) py-1 text-left last-of-type:border-b-0"
    >
      <CheckBox done={item.doneToday} size="full" />
      <span className="flex min-w-0 grow flex-col gap-1">
        <span className="text-[15px] font-semibold">{item.name}</span>
        <span className="flex flex-wrap gap-1">
          {chips.map((c, i) => (
            <span
              key={i}
              className="flex items-center gap-1 border border-(--line) px-[5px] py-px text-[11px]"
            >
              <span className="size-2 shrink-0" style={{ background: c.color }} />
              {c.name}
            </span>
          ))}
        </span>
      </span>
      <span
        className={`flex shrink-0 items-center gap-1 font-mono text-xs font-bold ${streak > 0 ? "text-(--warn)" : "text-(--muted)"}`}
      >
        <FlameIcon />
        {streak}d
      </span>
    </button>
  );
}

/**
 * The day's habits with optimistic toggling. "compact" is the hábitos_hoy row of Inicio
 * (DashRetro); "full" is the /habitos row (HabitosRetro).
 */
export function HabitChecklist({
  items,
  today,
  variant = "compact",
}: {
  items: ChecklistItem[];
  today: LocalDate;
  variant?: "compact" | "full";
}) {
  const [optimistic, setOptimistic] = useOptimistic(
    items,
    (state, change: { id: string; done: boolean }) =>
      state.map((i) => (i.id === change.id ? { ...i, doneToday: change.done } : i)),
  );
  const [failed, setFailed] = useState(false);
  const router = useRouter();

  // PWA abierta de un día para otro: al volver a primer plano, recalcula el día.
  useEffect(() => {
    function onVisible() {
      if (document.visibilityState !== "hidden" && todayLocal() !== today) router.refresh();
    }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [today, router]);

  function toggle(item: ChecklistItem) {
    const done = !item.doneToday;
    setFailed(false);
    startTransition(async () => {
      setOptimistic({ id: item.id, done });
      let ok = false;
      try {
        ok = (await setHabitLog({ habitId: item.id, date: today, done })).ok;
      } catch {
        ok = false;
      }
      if (!ok) {
        setFailed(true);
        router.refresh();
      }
    });
  }

  if (items.length === 0) {
    return (
      <div className="flex min-h-11 items-center justify-between gap-3 text-sm">
        <span className="text-(--muted)">Aún no tienes hábitos.</span>
        <Link
          href="/habitos/editar"
          className="flex min-h-11 items-center font-semibold text-(--accent) underline"
        >
          Crear hábito
        </Link>
      </div>
    );
  }

  return (
    <div>
      {optimistic.map((item) =>
        variant === "full" ? (
          <FullRow key={item.id} item={item} onToggle={() => toggle(item)} />
        ) : (
          <button
            key={item.id}
            type="button"
            role="checkbox"
            aria-checked={item.doneToday}
            onClick={() => toggle(item)}
            className="flex min-h-11 w-full cursor-pointer items-center gap-3 py-1 text-left text-sm"
          >
            <CheckBox done={item.doneToday} size="compact" />
            <span className="flex grow flex-col">
              <span>{item.name}</span>
              {item.categories.length > 0 && (
                <span className="text-xs text-(--muted)">
                  {joinSpanish(item.categories.map((c) => c.name))}
                </span>
              )}
            </span>
            <span className="text-xs text-(--muted)">
              {streakLabel(item.streakBefore + (item.doneToday ? 1 : 0))}
            </span>
          </button>
        ),
      )}
      <p aria-live="polite" className="text-xs text-(--ink)">
        {failed ? "No se guardó. Intenta de nuevo." : ""}
      </p>
    </div>
  );
}
