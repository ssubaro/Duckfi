"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { Window } from "@/components/ui/Window";
import { GoalChart, type GoalChartGeometry } from "./GoalChart";

/** Simulator extras in cents, as strings (SIMULATOR_EXTRAS in lib/domain/goals). */
export type SimulatorExtra = "0" | "50000" | "100000";

export interface GoalScenario {
  geometry: GoalChartGeometry;
  tone: "up" | "warn";
  text: string;
  ariaLabel: string;
}

export interface GoalsWindowGoal {
  id: string;
  name: string;
  pctLabel: string;
  /** Computed on the server for each simulator extra: the client never receives cents. */
  scenarios: Record<SimulatorExtra, GoalScenario>;
}

// Hypothetical amounts, not user data: they stay visible in private mode (plan ruling).
const EXTRAS: { value: SimulatorExtra; label: string }[] = [
  { value: "0", label: "+$0" },
  { value: "50000", label: "+$500" },
  { value: "100000", label: "+$1,000" },
];

const ARCHIVED_LINK =
  "inline-flex min-h-11 items-center text-xs font-bold text-(--accent) underline underline-offset-4";

const ADD_LINK =
  "inline-flex min-h-11 items-center self-start border-2 border-dashed border-(--line) px-3 text-xs font-bold text-(--ink)";

/**
 * metas.exe of /metas (MetasRetro): one "Aporte extra por quincena" selector shared by every
 * goal, and per goal its name, %, chart and the text of the chosen scenario. Archived goals
 * are not listed: the foot links to /metas/archivadas when there are any (plan ruling).
 */
export function GoalsWindow({
  totalLabel,
  goals,
  archivedCount = 0,
}: {
  totalLabel: string;
  goals: readonly GoalsWindowGoal[];
  archivedCount?: number;
}) {
  const [extra, setExtra] = useState<SimulatorExtra>("0");
  const labelId = useId();
  // One polite live region for the whole window: a click announces every goal once,
  // instead of one announcement per goal paragraph. Empty until the first click.
  const [announcement, setAnnouncement] = useState("");

  function pick(value: SimulatorExtra) {
    setExtra(value);
    setAnnouncement(goals.map((g) => `${g.name}: ${g.scenarios[value].text}`).join(" "));
  }

  return (
    <Window title="metas.exe" variant="secondary" collapsible={false} aside={totalLabel}>
      <div className="flex flex-col gap-4">
        {goals.length === 0 ? (
          <p className="text-sm text-(--muted)">Aún no tienes metas.</p>
        ) : (
          <>
            <div
              role="group"
              aria-labelledby={labelId}
              className="flex flex-wrap items-center gap-2"
            >
              <span id={labelId} className="text-xs text-(--muted)">
                Aporte extra por quincena
              </span>
              {EXTRAS.map((e) => {
                const on = e.value === extra;
                return (
                  <button
                    key={e.value}
                    type="button"
                    aria-pressed={on}
                    onClick={() => pick(e.value)}
                    className={`h-11 cursor-pointer border-2 border-(--line) px-2.5 text-xs font-bold ${
                      on ? "bg-(--tab-on) text-(--tab-on-ink)" : "bg-(--surface) text-(--ink)"
                    }`}
                  >
                    {e.label}
                  </button>
                );
              })}
            </div>
            <p aria-live="polite" className="sr-only">
              {announcement}
            </p>
            {goals.map((g) => {
              const s = g.scenarios[extra];
              return (
                <article key={g.id} aria-label={g.name} className="flex flex-col gap-1.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <Link
                      href={`/metas/${g.id}`}
                      className="inline-flex min-h-11 min-w-0 items-center text-[15px] font-bold text-(--ink) hover:underline"
                    >
                      {g.name}
                    </Link>
                    <span className="font-pixel shrink-0 text-[26px] leading-none">
                      {g.pctLabel}
                    </span>
                  </div>
                  <GoalChart geometry={s.geometry} tone={s.tone} ariaLabel={s.ariaLabel} />
                  <p className="text-[13px] leading-[1.4]">{s.text}</p>
                </article>
              );
            })}
          </>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link href="/metas/nueva" className={ADD_LINK}>
            + META
          </Link>
          {archivedCount > 0 && (
            <Link href="/metas/archivadas" className={ARCHIVED_LINK}>
              Metas archivadas ({archivedCount})
            </Link>
          )}
        </div>
      </div>
    </Window>
  );
}
