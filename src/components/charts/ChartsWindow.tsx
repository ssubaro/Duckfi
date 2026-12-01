"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import type { CategorySlice } from "@/lib/domain/dashboard";
import { Window, type WindowProps } from "@/components/ui/Window";
import { Donut } from "./Donut";
import { SavingsBars, type SavingsPoint } from "./SavingsBars";
import { TrendChart, type TrendPoint } from "./TrendChart";

const TABS = ["RUBROS", "TENDENCIA", "AHORRO"] as const;

export type ChartsWindowProps = {
  breakdown: CategorySlice[];
  trend: TrendPoint[];
  savings: SavingsPoint[];
  /** Decided on the server; when true no formatted amount is rendered. */
  hidden: boolean;
  /** Whether the viewed period is the current one (last bar reads "N% AHORA"). */
  isCurrent: boolean;
  windowProps?: Partial<Pick<WindowProps, "minimized" | "onToggleMinimize" | "dragHandle">>;
};

export function ChartsWindow({
  breakdown,
  trend,
  savings,
  hidden,
  isCurrent,
  windowProps,
}: ChartsWindowProps) {
  const [tab, setTab] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(e: KeyboardEvent) {
    const delta = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!delta) return;
    e.preventDefault();
    const next = (tab + delta + TABS.length) % TABS.length;
    setTab(next);
    refs.current[next]?.focus();
  }

  return (
    <Window title="graficas.exe" {...windowProps}>
      <div className="-m-3">
        <div
          role="tablist"
          aria-label="Gráficas"
          onKeyDown={onKeyDown}
          className="grid grid-cols-3 border-b-2 border-(--line)"
        >
          {TABS.map((label, i) => (
            <button
              key={label}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`charts-tab-${i}`}
              aria-selected={tab === i}
              aria-controls="charts-panel"
              tabIndex={tab === i ? 0 : -1}
              onClick={() => setTab(i)}
              className={`h-11 cursor-pointer font-mono text-[11px] font-bold ${
                i < TABS.length - 1 ? "border-r-2 border-(--line)" : ""
              } ${tab === i ? "bg-(--tab-on) text-(--tab-on-ink)" : "bg-(--surface) text-(--ink)"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div
          role="tabpanel"
          id="charts-panel"
          aria-labelledby={`charts-tab-${tab}`}
          className="box-border min-h-[164px] p-3"
        >
          {tab === 0 && <Donut breakdown={breakdown} hidden={hidden} />}
          {tab === 1 && <TrendChart trend={trend} hidden={hidden} />}
          {tab === 2 && <SavingsBars savings={savings} isCurrent={isCurrent} />}
        </div>
      </div>
    </Window>
  );
}
