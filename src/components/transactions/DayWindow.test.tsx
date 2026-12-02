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
  },
];

describe("DayWindow", () => {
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
