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
import { PorPagarWindow, type PorPagarWindowProps } from "@/components/scheduled/PorPagarWindow";
import { ValesWindow, type ValesWindowProps } from "@/components/vales/ValesWindow";
import { WindowBoard } from "@/components/ui/WindowBoard";
import type { Layout } from "@/lib/domain/layout";
import { SummaryWindow, type SummaryKpi } from "./SummaryWindow";

const TITLES = {
  habitos: "hábitos_hoy",
  por_pagar: "por_pagar.dat",
  graficas: "graficas.exe",
  resumen: "resumen.dat",
  presupuestos: "presupuestos.txt",
  vales: "vales.dat",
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
  /** null: sin cuenta Vales activa, la ventana no se dibuja. */
  vales: Omit<ValesWindowProps, "windowProps"> | null;
  /** null: sin pagos programados, la ventana no se dibuja. Solo etiquetas: sin montos crudos. */
  porPagar: Omit<PorPagarWindowProps, "windowProps"> | null;
}

/**
 * Las ventanas de Inicio. WindowBoard recibe funciones de render, que no pueden cruzar del
 * servidor al cliente: este componente cliente las arma con datos ya serializables.
 */
export function InicioBoard({
  initial,
  charts,
  kpis,
  habits,
  budgets,
  vales,
  porPagar,
}: InicioBoardProps) {
  return (
    <WindowBoard
      screen="inicio"
      initial={initial}
      titles={TITLES}
      className="flex flex-col gap-3"
      omit={[...(vales ? [] : (["vales"] as const)), ...(porPagar ? [] : (["por_pagar"] as const))]}
      windows={{
        habitos: (p) => <HabitsTodayWindow {...habits} windowProps={p} />,
        por_pagar: (p) => (porPagar ? <PorPagarWindow {...porPagar} windowProps={p} /> : null),
        graficas: (p) => <ChartsWindow {...charts} windowProps={p} />,
        resumen: (p) => <SummaryWindow kpis={kpis} windowProps={p} />,
        presupuestos: (p) => <BudgetCellsWindow {...budgets} windowProps={p} />,
        vales: (p) => (vales ? <ValesWindow {...vales} windowProps={p} /> : null),
      }}
    />
  );
}
