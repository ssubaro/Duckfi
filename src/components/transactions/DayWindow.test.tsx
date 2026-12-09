import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { TxRow } from "@/lib/domain/transactions";
import { DayWindow } from "./DayWindow";

const rows: TxRow[] = [
  {
    id: "00000000-0000-0000-0000-000000000001",
    kind: "expense",
    amountCents: 14550,
    occurredAt: "2026-12-01T18:00:00Z",
    note: null,
    source: "web",
    categoryId: "00000000-0000-0000-0000-00000000c001",
    categoryName: "Comida",
    colorIndex: 0,
    accountName: "Débito",
    voucher: false,
  },
  {
    id: "00000000-0000-0000-0000-000000000002",
    kind: "income",
    amountCents: 500000,
    occurredAt: "2026-12-01T19:00:00Z",
    note: null,
    source: "web",
    categoryId: "00000000-0000-0000-0000-00000000c002",
    categoryName: "Sueldo",
    colorIndex: 1,
    accountName: "Débito",
    voucher: false,
  },
];

const voucherRow: TxRow = {
  ...rows[0]!,
  id: "00000000-0000-0000-0000-000000000003",
  amountCents: 30000,
  categoryName: "Súper",
  accountName: "Vales",
  voucher: true,
};

describe("DayWindow", () => {
  it("fila de vales: etiqueta VALES y no suma al total del día", () => {
    const { container } = render(<DayWindow date="2026-12-01" rows={[...rows, voucherRow]} />);
    expect(container.textContent).toContain("VALES");
    expect(container.textContent).toContain("−$300");
    // Total del día = +5,000 − 145.50 = $4,854.50 (sin los $300 de vales).
    expect(container.textContent).toContain("$4,854.50");
  });

  it("etiquetas por origen: scheduled=AUTO, api=IPHONE, web=ninguna", () => {
    const base = rows[0]!;
    const auto = render(<DayWindow date="2026-12-01" rows={[{ ...base, source: "scheduled" }]} />);
    expect(auto.container.textContent).toContain("AUTO");
    expect(auto.container.textContent).not.toContain("IPHONE");
    const api = render(<DayWindow date="2026-12-01" rows={[{ ...base, source: "api" }]} />);
    expect(api.container.textContent).toContain("IPHONE");
    expect(api.container.textContent).not.toContain("AUTO");
    const web = render(<DayWindow date="2026-12-01" rows={[base]} />);
    expect(web.container.textContent).not.toMatch(/AUTO|IPHONE/);
  });

  it("muestra montos con signo", () => {
    const { container } = render(<DayWindow date="2026-12-01" rows={rows} />);
    expect(container.textContent).toContain("−$145.50");
    expect(container.textContent).toContain("+$5,000");
  });

  it("oculto: filas y total del día como $■■■■, sin cifras", () => {
    const { container } = render(<DayWindow date="2026-12-01" rows={rows} hidden />);
    expect(container.textContent).not.toMatch(/\$\d/);
    expect(container.textContent?.match(/\$■■■■/g)).toHaveLength(3);
  });
});
