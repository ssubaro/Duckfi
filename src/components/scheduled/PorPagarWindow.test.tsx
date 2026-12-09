import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PorPagarWindow, type PorPagarRow } from "./PorPagarWindow";

const { payOccurrence, skipOccurrence, refresh } = vi.hoisted(() => ({
  payOccurrence: vi.fn(),
  skipOccurrence: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock("@/app/(app)/ajustes/pagos/actions", () => ({ payOccurrence, skipOccurrence }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const OCC = "11111111-1111-4111-8111-111111111111";

function row(over: Partial<PorPagarRow> = {}): PorPagarRow {
  return {
    key: "k1",
    occurrenceId: OCC,
    name: "Netflix",
    kind: "expense",
    amountLabel: "$199",
    dueLabel: "Hoy",
    overdue: false,
    actionable: true,
    mode: "manual",
    ...over,
  };
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => {
  vi.clearAllMocks();
  payOccurrence.mockResolvedValue({ ok: true });
  skipOccurrence.mockResolvedValue({ ok: true });
});

describe("PorPagarWindow", () => {
  it("título por_pagar.dat y fila de gasto manual con sus dos botones ≥ 44 px", () => {
    render(<PorPagarWindow items={[row()]} />);
    expect(screen.getByRole("region", { name: "por_pagar.dat" })).toBeInTheDocument();
    expect(screen.getByText("Netflix")).toBeInTheDocument();
    expect(screen.getByText("Hoy")).toBeInTheDocument();
    expect(screen.getByText("$199")).toBeInTheDocument();
    for (const name of ["YA LO PAGUÉ", "NO ESTE MES"]) {
      expect(screen.getByRole("button", { name })).toHaveClass("min-h-11");
    }
  });

  it("un vencido dice Vencido", () => {
    render(<PorPagarWindow items={[row({ overdue: true, dueLabel: "Vencido · 7 dic" })]} />);
    expect(screen.getByText("Vencido · 7 dic")).toBeInTheDocument();
  });

  it("un ingreso manual ofrece YA LO COBRÉ", () => {
    render(<PorPagarWindow items={[row({ kind: "income", name: "Renta" })]} />);
    expect(screen.getByRole("button", { name: "YA LO COBRÉ" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "YA LO PAGUÉ" })).not.toBeInTheDocument();
  });

  it("una fila automática futura no tiene botones y dice AUTO", () => {
    render(
      <PorPagarWindow
        items={[
          row({ occurrenceId: null, actionable: false, mode: "auto", dueLabel: "Vie 11 dic" }),
        ]}
      />,
    );
    expect(screen.getByText("AUTO")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /YA LO|NO ESTE MES/ })).not.toBeInTheDocument();
  });

  it("YA LO PAGUÉ abre un campo de otro monto vacío y CONFIRMAR paga el monto de la ocurrencia", async () => {
    render(<PorPagarWindow items={[row()]} />);
    click("YA LO PAGUÉ");
    expect(screen.getByLabelText("Otro monto (opcional)")).toHaveValue("");
    click("CONFIRMAR");
    await waitFor(() => expect(payOccurrence).toHaveBeenCalledWith(OCC, undefined));
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("con otro monto escrito paga en centavos", async () => {
    render(<PorPagarWindow items={[row()]} />);
    click("YA LO PAGUÉ");
    fireEvent.change(screen.getByLabelText("Otro monto (opcional)"), {
      target: { value: "250.50" },
    });
    click("CONFIRMAR");
    await waitFor(() => expect(payOccurrence).toHaveBeenCalledWith(OCC, 25_050));
  });

  it("un monto inválido muestra error y no llama a la acción", () => {
    render(<PorPagarWindow items={[row()]} />);
    click("YA LO PAGUÉ");
    fireEvent.change(screen.getByLabelText("Otro monto (opcional)"), { target: { value: "abc" } });
    click("CONFIRMAR");
    expect(screen.getByRole("alert")).toHaveTextContent("Escribe un monto válido");
    expect(payOccurrence).not.toHaveBeenCalled();
  });

  it("mientras la acción corre los botones quedan disabled (anti doble toque)", async () => {
    let resolve!: (v: { ok: true }) => void;
    payOccurrence.mockReturnValue(new Promise((r) => (resolve = r)));
    render(<PorPagarWindow items={[row()]} />);
    click("YA LO PAGUÉ");
    click("CONFIRMAR");
    await waitFor(() => expect(screen.getByRole("button", { name: "CONFIRMAR" })).toBeDisabled());
    expect(screen.getByRole("button", { name: "VOLVER" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "CONFIRMAR" }));
    expect(payOccurrence).toHaveBeenCalledTimes(1);
    resolve({ ok: true });
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("NO ESTE MES llama a skipOccurrence y deshabilita los botones mientras corre", async () => {
    let resolve!: (v: { ok: true }) => void;
    skipOccurrence.mockReturnValue(new Promise((r) => (resolve = r)));
    render(<PorPagarWindow items={[row()]} />);
    click("NO ESTE MES");
    await waitFor(() => expect(skipOccurrence).toHaveBeenCalledWith(OCC));
    await waitFor(() => expect(screen.getByRole("button", { name: "YA LO PAGUÉ" })).toBeDisabled());
    resolve({ ok: true });
    await waitFor(() => expect(refresh).toHaveBeenCalled());
  });

  it("un error de la acción se muestra en role=alert y no refresca", async () => {
    skipOccurrence.mockResolvedValue({ ok: false, error: "No encontramos ese pago" });
    render(<PorPagarWindow items={[row()]} />);
    click("NO ESTE MES");
    expect(await screen.findByRole("alert")).toHaveTextContent("No encontramos ese pago");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("sin pendientes ni próximos: Nada por pagar en los próximos 7 días", () => {
    render(<PorPagarWindow items={[]} />);
    expect(screen.getByText("Nada por pagar en los próximos 7 días")).toBeInTheDocument();
  });

  it("modo privado: el monto llega enmascarado y el campo de otro monto no se precarga", () => {
    const { container } = render(<PorPagarWindow items={[row({ amountLabel: "$■■■■" })]} />);
    expect(screen.getByText("$■■■■")).toBeInTheDocument();
    expect(container.innerHTML).not.toContain("199");
    click("YA LO PAGUÉ");
    expect(screen.getByLabelText("Otro monto (opcional)")).toHaveValue("");
  });
});
