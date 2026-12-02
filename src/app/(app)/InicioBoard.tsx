"use client";

import {
  BudgetCellsWindow,
  type BudgetCellsWindowProps,
} from "@/components/budgets/BudgetCellsWindow";
import { ChartsWindow, type ChartsWindowProps } from "@/components/charts/ChartsWindow";
import {
  HabitsTodayWindow,
  type HabitsTodayWindowProps,
} from "@/components/habits/HabitsTodayWindow";
import { WindowBoard } from "@/components/ui/WindowBoard";
import type { Layout } from "@/lib/domain/layout";
import { SummaryWindow, type SummaryKpi } from "./SummaryWindow";

const TITLES = {
  habitos: "hábitos_hoy",
  graficas: "graficas.exe",
  resumen: "resumen.dat",
  presupuestos: "presupuestos.txt",
} as const;

export interface InicioBoardProps {
  initial: Layout;
  /** Ya enmascarados en el servidor si el modo privado está activo. */
  charts: Omit<ChartsWindowProps, "windowProps">;
  kpis: SummaryKpi[];
  /** Siempre el día de hoy, aunque se vea un periodo cerrado. */
  habits: Omit<HabitsTodayWindowProps, "windowProps">;
  /** Solo nombres y porcentajes: no lleva montos. */
  budgets: Omit<BudgetCellsWindowProps, "windowProps">;
}

/**
 * Las ventanas de Inicio. WindowBoard recibe funciones de render, que no pueden cruzar del
 * servidor al cliente: este componente cliente las arma con datos ya serializables.
 */
export function InicioBoard({ initial, charts, kpis, habits, budgets }: InicioBoardProps) {
  return (
    <WindowBoard
      screen="inicio"
      initial={initial}
      titles={TITLES}
      className="flex flex-col gap-3"
      windows={{
        habitos: (p) => <HabitsTodayWindow {...habits} windowProps={p} />,
        graficas: (p) => <ChartsWindow {...charts} windowProps={p} />,
        resumen: (p) => <SummaryWindow kpis={kpis} windowProps={p} />,
        presupuestos: (p) => <BudgetCellsWindow {...budgets} windowProps={p} />,
      }}
    />
  );
}
