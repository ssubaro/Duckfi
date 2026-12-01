import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HabitChecklist, type ChecklistItem } from "./HabitChecklist";

const setHabitLog = vi.fn();
vi.mock("@/app/(app)/habitos/actions", () => ({
  setHabitLog: (input: unknown) => setHabitLog(input),
}));

const item: ChecklistItem = {
  id: "h1",
  name: "Cocinar en casa",
  categoryNames: ["Comida", "Café"],
  doneToday: false,
  streakBefore: 4,
};

beforeEach(() => setHabitLog.mockReset());

describe("HabitChecklist", () => {
  it("marca el hábito, sube la racha y llama la acción", async () => {
    let release: (v: { ok: true }) => void = () => {};
    setHabitLog.mockReturnValue(new Promise((r) => (release = r)));
    render(<HabitChecklist items={[item]} today="2026-12-01" />);
    const box = screen.getByRole("checkbox", { name: /Cocinar en casa/ });
    expect(box).toHaveAttribute("aria-checked", "false");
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
    expect(box).toHaveAttribute("aria-checked", "false");
    expect(screen.getByText("4 días")).toBeInTheDocument();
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
