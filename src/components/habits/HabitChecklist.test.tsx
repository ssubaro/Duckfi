import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HabitChecklist, type ChecklistItem } from "./HabitChecklist";

const setHabitLog = vi.fn();
vi.mock("@/app/(app)/habitos/actions", () => ({
  setHabitLog: (input: unknown) => setHabitLog(input),
}));

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const todayLocal = vi.fn();
vi.mock("@/lib/domain/period", async (orig) => ({
  ...(await orig<typeof import("@/lib/domain/period")>()),
  todayLocal: () => todayLocal(),
}));

const item: ChecklistItem = {
  id: "h1",
  name: "Cocinar en casa",
  categories: [
    { name: "Comida", colorIndex: 0 },
    { name: "Café", colorIndex: 3 },
  ],
  doneToday: false,
  streakBefore: 4,
};

beforeEach(() => {
  setHabitLog.mockReset();
  refresh.mockReset();
  todayLocal.mockReset();
  todayLocal.mockReturnValue("2026-12-01");
});

describe("HabitChecklist", () => {
  it("marca el hábito, sube la racha y llama la acción", async () => {
    let release: (v: { ok: true }) => void = () => {};
    setHabitLog.mockReturnValue(new Promise((r) => (release = r)));
    render(<HabitChecklist items={[item]} today="2026-12-01" />);
    const box = screen.getByRole("checkbox", { name: /Cocinar en casa/ });
    await waitFor(() => expect(box).toHaveAttribute("aria-checked", "false"));
    expect(screen.getByText("4 días")).toBeInTheDocument();
    expect(screen.getByText("Comida y Café")).toBeInTheDocument();
    fireEvent.click(box);
    await waitFor(() => expect(box).toHaveAttribute("aria-checked", "true"));
    expect(screen.getByText("5 días")).toBeInTheDocument();
    expect(setHabitLog).toHaveBeenCalledWith({ habitId: "h1", date: "2026-12-01", done: true });
    await act(async () => release({ ok: true }));
  });

  it("si la acción falla, revierte y muestra el error", async () => {
    setHabitLog.mockResolvedValue({ ok: false, error: "x" });
    render(<HabitChecklist items={[item]} today="2026-12-01" />);
    const box = screen.getByRole("checkbox", { name: /Cocinar en casa/ });
    fireEvent.click(box);
    expect(await screen.findByText("No se guardó. Intenta de nuevo.")).toBeInTheDocument();
    await waitFor(() => expect(box).toHaveAttribute("aria-checked", "false"));
    expect(screen.getByText("4 días")).toBeInTheDocument();
  });

  it("si la acción lanza (red), revierte, muestra el error y refresca", async () => {
    setHabitLog.mockRejectedValue(new Error("network"));
    render(<HabitChecklist items={[item]} today="2026-12-01" />);
    const box = screen.getByRole("checkbox", { name: /Cocinar en casa/ });
    fireEvent.click(box);
    expect(await screen.findByText("No se guardó. Intenta de nuevo.")).toBeInTheDocument();
    await waitFor(() => expect(box).toHaveAttribute("aria-checked", "false"));
    expect(screen.getByText("4 días")).toBeInTheDocument();
    expect(refresh).toHaveBeenCalled();
  });

  it("si la acción devuelve ok:false, refresca para recalcular el día", async () => {
    setHabitLog.mockResolvedValue({ ok: false, error: "x" });
    render(<HabitChecklist items={[item]} today="2026-12-01" />);
    fireEvent.click(screen.getByRole("checkbox", { name: /Cocinar en casa/ }));
    await screen.findByText("No se guardó. Intenta de nuevo.");
    expect(refresh).toHaveBeenCalled();
  });

  it("al volver a ser visible en otro día, refresca", () => {
    render(<HabitChecklist items={[item]} today="2026-12-01" />);
    document.dispatchEvent(new Event("visibilitychange"));
    expect(refresh).not.toHaveBeenCalled();
    todayLocal.mockReturnValue("2026-12-02");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("variante full: chips de rubro, Sin rubro, racha en Nd y fila de 58 px", async () => {
    let release: (v: { ok: true }) => void = () => {};
    setHabitLog.mockReturnValue(new Promise((r) => (release = r)));
    const plain: ChecklistItem = {
      ...item,
      id: "h2",
      name: "Leer",
      categories: [],
      streakBefore: 0,
    };
    render(<HabitChecklist items={[item, plain]} today="2026-12-01" variant="full" />);
    const box = screen.getByRole("checkbox", { name: /Cocinar en casa/ });
    expect(box).toHaveClass("min-h-[58px]");
    expect(box).toHaveAccessibleName("Cocinar en casa, Comida y Café, racha de 4 días");
    expect(box).toHaveTextContent("4d");
    expect(screen.getByText("Comida")).toBeInTheDocument();
    expect(screen.getByText("Café")).toBeInTheDocument();
    const leer = screen.getByRole("checkbox", { name: /Leer/ });
    expect(leer).toHaveTextContent("Sin rubro");
    expect(leer).toHaveTextContent("0d");
    expect(leer).toHaveAccessibleName("Leer, sin rubro, racha de 0 días");
    fireEvent.click(box);
    await waitFor(() => expect(box).toHaveTextContent("5d"));
    expect(box).toHaveAccessibleName("Cocinar en casa, Comida y Café, racha de 5 días");
    await act(async () => release({ ok: true }));
  });

  it("sin hábitos ofrece crear uno", () => {
    render(<HabitChecklist items={[]} today="2026-12-01" />);
    expect(screen.getByText("Aún no tienes hábitos.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Crear hábito" })).toHaveAttribute(
      "href",
      "/habitos/editar",
    );
  });
});
