import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./actions", () => ({ addContribution: vi.fn(), deleteContribution: vi.fn() }));

const { addContribution, deleteContribution } = await import("./actions");
const { ContributionsEditor } = await import("./ContributionsEditor");

const items = [
  { id: "a1", dateLabel: "2 dic 2026", amountLabel: "$2,000" },
  { id: "a2", dateLabel: "17 nov 2026", amountLabel: "$500" },
];

async function flush() {
  await act(async () => {});
}

beforeEach(() => {
  vi.mocked(addContribution).mockReset().mockResolvedValue({ ok: true });
  vi.mocked(deleteContribution).mockReset().mockResolvedValue({ ok: true });
});

describe("ContributionsEditor", () => {
  it("aportes.dat: Monto decimal, Fecha con hoy por defecto (máximo hoy) y la lista", () => {
    render(<ContributionsEditor goalId="g1" today="2026-12-02" items={items} />);
    expect(screen.getByRole("region", { name: "aportes.dat" })).toBeInTheDocument();
    expect(screen.getByLabelText("Monto")).toHaveAttribute("inputmode", "decimal");
    const date = screen.getByLabelText("Fecha");
    expect(date).toHaveValue("2026-12-02");
    expect(date).toHaveAttribute("max", "2026-12-02");
    const rows = screen.getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("2 dic 2026");
    expect(rows[0]).toHaveTextContent("$2,000");
  });

  it("Registrar aporte manda monto y fecha y limpia el monto", async () => {
    render(<ContributionsEditor goalId="g1" today="2026-12-02" items={[]} />);
    fireEvent.change(screen.getByLabelText("Monto"), { target: { value: "2,000" } });
    fireEvent.click(screen.getByRole("button", { name: "Registrar aporte" }));
    await flush();
    expect(addContribution).toHaveBeenCalledWith({
      goalId: "g1",
      amount: "2,000",
      date: "2026-12-02",
    });
    expect(screen.getByLabelText("Monto")).toHaveValue("");
    expect(screen.getByText("Aún no hay aportes.")).toBeInTheDocument();
  });

  it("el error de la acción se muestra y conserva lo escrito", async () => {
    vi.mocked(addContribution).mockResolvedValueOnce({
      ok: false,
      error: "La fecha no puede ser futura.",
    });
    render(<ContributionsEditor goalId="g1" today="2026-12-02" items={[]} />);
    fireEvent.change(screen.getByLabelText("Monto"), { target: { value: "100" } });
    fireEvent.click(screen.getByRole("button", { name: "Registrar aporte" }));
    await flush();
    expect(screen.getByRole("alert")).toHaveTextContent("La fecha no puede ser futura.");
    expect(screen.getByLabelText("Monto")).toHaveValue("100");
  });

  it('cada aporte tiene "Borrar aporte del {fecha}"', async () => {
    render(<ContributionsEditor goalId="g1" today="2026-12-02" items={items} />);
    const del = screen.getByRole("button", { name: "Borrar aporte del 17 nov 2026" });
    expect(del.className).toContain("min-h-11");
    fireEvent.click(del);
    await flush();
    expect(deleteContribution).toHaveBeenCalledWith("a2");
  });
});
