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
  categoryNames: string[];
  doneToday: boolean;
  /** Consecutive done days ending yesterday. */
  streakBefore: number;
}

export function HabitChecklist({ items, today }: { items: ChecklistItem[]; today: LocalDate }) {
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
      {optimistic.map((item) => (
        <button
          key={item.id}
          type="button"
          role="checkbox"
          aria-checked={item.doneToday}
          onClick={() => toggle(item)}
          className="flex min-h-11 w-full cursor-pointer items-center gap-3 py-1 text-left text-sm"
        >
          <span
            className="flex size-5 shrink-0 items-center justify-center border-2 border-(--line)"
            style={{ background: item.doneToday ? "var(--accent)" : "transparent" }}
          >
            {item.doneToday && (
              <svg
                width="12"
                height="12"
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
          <span className="flex grow flex-col">
            <span>{item.name}</span>
            {item.categoryNames.length > 0 && (
              <span className="text-xs text-(--muted)">{joinSpanish(item.categoryNames)}</span>
            )}
          </span>
          <span className="text-xs text-(--muted)">
            {streakLabel(item.streakBefore + (item.doneToday ? 1 : 0))}
          </span>
        </button>
      ))}
      <p aria-live="polite" className="text-xs text-(--ink)">
        {failed ? "No se guardó. Intenta de nuevo." : ""}
      </p>
    </div>
  );
}
