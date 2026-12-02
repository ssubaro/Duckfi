import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("./actions", () => ({ setGoalArchived: vi.fn(), deleteGoalAndLeave: vi.fn() }));

const { setGoalArchived, deleteGoalAndLeave } = await import("./actions");
const { GoalForm, GoalStatusActions } = await import("./GoalForm");

async function flush() {
  await act(async () => {});
}

beforeEach(() => {
  push.mockReset();
  vi.mocked(setGoalArchived).mockReset().mockResolvedValue({ ok: true });
  vi.mocked(deleteGoalAndLeave).mockReset().mockResolvedValue({ ok: true });
});

describe("GoalForm", () => {
  it("Nombre, Meta (decimal) y Fecha meta; GUARDAR manda los valores y vuelve a /metas", async () => {
    const action = vi.fn().mockResolvedValue({ ok: true });
    render(<GoalForm action={action} />);
    fireEvent.change(screen.getByLabelText("Nombre"), { target: { value: "Viaje" } });
    const target = screen.getByLabelText("Meta");
    expect(target).toHaveAttribute("inputmode", "decimal");
    fireEvent.change(target, { target: { value: "10,000" } });
    const date = screen.getByLabelText("Fecha meta");
    expect(date).toHaveAttribute("type", "date");
    fireEvent.change(date, { target: { value: "2027-12-01" } });
    fireEvent.click(screen.getByRole("button", { name: "GUARDAR" }));
    await flush();
    expect(action).toHaveBeenCalledWith({
      name: "Viaje",
      target: "10,000",
      targetDate: "2027-12-01",
    });
    expect(push).toHaveBeenCalledWith("/metas");
    expect(screen.getByRole("link", { name: "Cancelar" })).toHaveAttribute("href", "/metas");
  });

  it("muestra el error de la acción y no navega", async () => {
    const action = vi.fn().mockResolvedValue({ ok: false, error: "Elige una fecha válida" });
    render(<GoalForm action={action} />);
    fireEvent.click(screen.getByRole("button", { name: "GUARDAR" }));
    await flush();
    expect(screen.getByRole("alert")).toHaveTextContent("Elige una fecha válida");
    expect(push).not.toHaveBeenCalled();
  });

  it("modo privado: la meta llega vacía y se conserva con keepTarget", async () => {
    const action = vi.fn().mockResolvedValue({ ok: true });
    render(
      <GoalForm
        action={action}
        initial={{ name: "Viaje", target: null, targetDate: "2027-12-01" }}
      />,
    );
    const target = screen.getByLabelText("Meta");
    expect(target).toHaveValue("");
    expect(target).toHaveAttribute("placeholder", "Oculto en modo privado");
    fireEvent.click(screen.getByRole("button", { name: "GUARDAR" }));
    await flush();
    expect(action).toHaveBeenCalledWith({
      name: "Viaje",
      target: "",
      targetDate: "2027-12-01",
      keepTarget: true,
    });
  });
});

describe("GoalStatusActions", () => {
  it("Archivar meta / Restaurar meta", async () => {
    const { rerender } = render(<GoalStatusActions id="g1" archived={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Archivar meta" }));
    await flush();
    expect(setGoalArchived).toHaveBeenCalledWith("g1", true);
    rerender(<GoalStatusActions id="g1" archived />);
    fireEvent.click(screen.getByRole("button", { name: "Restaurar meta" }));
    await flush();
    expect(setGoalArchived).toHaveBeenCalledWith("g1", false);
  });

  it("Borrar meta pide confirmación y avisa que se borran los aportes", async () => {
    render(<GoalStatusActions id="g1" archived={false} />);
    fireEvent.click(screen.getByRole("button", { name: "Borrar meta" }));
    expect(screen.getByText("Se borran también sus aportes.")).toBeInTheDocument();
    expect(deleteGoalAndLeave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Confirmar borrado" }));
    await flush();
    expect(deleteGoalAndLeave).toHaveBeenCalledWith("g1");
  });
});
