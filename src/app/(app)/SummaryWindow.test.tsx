import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { buildSummaryKpis, SummaryWindow } from "./SummaryWindow";

const base = {
  current: { incomeCents: 2_080_000, expenseCents: 984_000 },
  previous: { incomeCents: 2_000_000, expenseCents: 900_000 },
  type: "quincena" as const,
  hidden: false,
  contributedCents: 0,
};

describe("buildSummaryKpis", () => {
  it("ingresos, gastos, tasa de ahorro y para metas con sus notas", () => {
    expect(buildSummaryKpis(base)).toEqual([
      { label: "Ingresos", value: "$20,800", note: "▲ 4% vs. anterior", tone: "up" },
      { label: "Gastos", value: "$9,840", note: "▲ 9% vs. anterior", tone: "warn" },
      { label: "Tasa de ahorro", value: "53%", note: "Meta 20%", tone: "muted" },
      { label: "Para metas", value: "$10,960", note: "Libre esta quincena", tone: "up" },
    ]);
  });

  it("bajadas: ingresos en warn y gastos en up", () => {
    const [income, expense] = buildSummaryKpis({
      ...base,
      current: { incomeCents: 1_000_000, expenseCents: 450_000 },
    });
    expect(income).toMatchObject({ note: "▼ 50% vs. anterior", tone: "warn" });
    expect(expense).toMatchObject({ note: "▼ 50% vs. anterior", tone: "up" });
  });

  it("sin anterior, sin cambio, sin ingresos y para metas negativo en mes", () => {
    const kpis = buildSummaryKpis({
      current: { incomeCents: 0, expenseCents: 900_000 },
      previous: { incomeCents: 0, expenseCents: 900_000 },
      type: "mes",
      hidden: false,
      contributedCents: 0,
    });
    expect(kpis[0]).toMatchObject({ note: "Sin datos del anterior", tone: "muted" });
    expect(kpis[1]).toMatchObject({ note: "Sin cambio vs. anterior", tone: "muted" });
    expect(kpis[2]).toMatchObject({ value: "—" });
    expect(kpis[3]).toMatchObject({ value: "−$9,000", note: "Libre este mes", tone: "warn" });
  });

  it("para metas = ingresos − gastos − aportes del periodo", () => {
    const input = { ...base, current: { incomeCents: 1_850_000, expenseCents: 984_000 } };
    expect(buildSummaryKpis({ ...input, contributedCents: 300_000 })[3]).toEqual({
      label: "Para metas",
      value: "$5,660",
      note: "Libre esta quincena",
      tone: "up",
    });
    expect(buildSummaryKpis({ ...input, contributedCents: 1_000_000 })[3]).toMatchObject({
      value: "−$1,340",
      tone: "warn",
    });
    expect(buildSummaryKpis({ ...input, contributedCents: 300_000, hidden: true })[3]?.value).toBe(
      "$■■■■",
    );
  });

  it("modo privado: oculta los montos pero no los porcentajes", () => {
    const kpis = buildSummaryKpis({ ...base, hidden: true });
    expect(kpis.map((k) => k.value)).toEqual(["$■■■■", "$■■■■", "53%", "$■■■■"]);
    expect(kpis[0]?.note).toBe("▲ 4% vs. anterior");
  });
});

describe("SummaryWindow", () => {
  it("muestra resumen.dat con los 4 KPIs", () => {
    render(<SummaryWindow kpis={buildSummaryKpis(base)} />);
    const win = screen.getByRole("region", { name: "resumen.dat" });
    for (const label of ["Ingresos", "Gastos", "Tasa de ahorro", "Para metas"]) {
      expect(within(win).getByText(label)).toBeInTheDocument();
    }
    expect(within(win).getByText("$9,840")).toBeInTheDocument();
    expect(within(win).getByText("▲ 9% vs. anterior")).toHaveClass("text-(--warn)");
  });
});
