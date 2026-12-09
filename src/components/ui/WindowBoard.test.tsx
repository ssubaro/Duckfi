import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ActionResult } from "@/lib/action-result";
import { Window } from "./Window";
import { WindowBoard, type WindowBoardProps } from "./WindowBoard";

const saveLayout = vi.fn<(input: unknown) => Promise<ActionResult>>();
vi.mock("@/app/(app)/layout-actions", () => ({
  saveLayout: (input: unknown) => saveLayout(input),
}));

const TITLES = {
  habitos: "hábitos_hoy",
  por_pagar: "por_pagar.dat",
  graficas: "graficas.exe",
  resumen: "resumen.dat",
  presupuestos: "presupuestos.txt",
  vales: "vales.dat",
} as const;

const WINDOWS: WindowBoardProps["windows"] = {
  por_pagar: (p) => (
    <Window title="por_pagar.dat" {...p}>
      contenido por_pagar
    </Window>
  ),
  habitos: (p) => (
    <Window title="hábitos_hoy" {...p}>
      contenido habitos
    </Window>
  ),
  graficas: (p) => (
    <Window title="graficas.exe" {...p}>
      contenido graficas
    </Window>
  ),
  resumen: (p) => (
    <Window title="resumen.dat" {...p}>
      contenido resumen
    </Window>
  ),
  presupuestos: (p) => (
    <Window title="presupuestos.txt" {...p}>
      contenido presupuestos
    </Window>
  ),
  vales: (p) => (
    <Window title="vales.dat" {...p}>
      contenido vales
    </Window>
  ),
};

function renderBoard(
  initial: WindowBoardProps["initial"],
  omit: WindowBoardProps["omit"] = ["vales", "por_pagar"],
) {
  return render(
    <WindowBoard screen="inicio" initial={initial} titles={TITLES} windows={WINDOWS} omit={omit} />,
  );
}

/** Títulos de las ventanas en el orden en que aparecen. */
function renderedOrder() {
  return screen.getAllByRole("region").map((el) => el.getAttribute("aria-label"));
}

function deferred() {
  let resolve!: (r: ActionResult) => void;
  const promise = new Promise<ActionResult>((r) => (resolve = r));
  return { promise, resolve };
}

async function flush() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
}

/** Mueve una ventana con el teclado: espacio, flecha, espacio (como un lector de pantalla). */
async function keyboardMove(title: string, key: "ArrowDown" | "ArrowUp") {
  const handle = screen.getByRole("button", { name: `Mover ${title}` });
  handle.focus();
  fireEvent.keyDown(handle, { key: " ", code: "Space" });
  await flush();
  fireEvent.keyDown(handle, { key, code: key });
  await flush();
  fireEvent.keyDown(handle, { key: " ", code: "Space" });
  await flush();
}

describe("WindowBoard", () => {
  beforeEach(() => {
    saveLayout.mockReset();
    // jsdom no hace layout: cada ventana ocupa una franja de 100 px según su posición en el DOM.
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
      this: HTMLElement,
    ) {
      const item = this.dataset.windowId ? this : null;
      const index = item ? [...item.parentElement!.children].indexOf(item) : 0;
      const top = item ? index * 100 : 0;
      const height = item ? 80 : 0;
      const width = item ? 300 : 0;
      return {
        x: 0,
        y: top,
        top,
        left: 0,
        width,
        height,
        bottom: top + height,
        right: width,
        toJSON: () => ({}),
      } as DOMRect;
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("omit no dibuja la ventana pero las demás se reordenan y guardan con ella en el orden", async () => {
    saveLayout.mockResolvedValue({ ok: true });
    renderBoard({
      order: ["vales", "habitos", "graficas", "resumen", "presupuestos"],
      minimized: [],
    });
    expect(renderedOrder()).toEqual([
      "hábitos_hoy",
      "graficas.exe",
      "resumen.dat",
      "presupuestos.txt",
    ]);
    await keyboardMove("hábitos_hoy", "ArrowDown");
    expect(renderedOrder()[1]).toBe("hábitos_hoy");
    expect(saveLayout).toHaveBeenCalledTimes(1);
  });

  it("sin omit se dibuja vales.dat", () => {
    renderBoard({ order: ["vales"], minimized: [] }, []);
    expect(screen.getByText("contenido vales")).toBeInTheDocument();
  });

  it("respeta el orden inicial y muestra minimizada la ventana de initial.minimized", () => {
    renderBoard({
      order: ["resumen", "graficas", "habitos", "presupuestos", "por_pagar", "vales"],
      minimized: ["resumen"],
    });
    expect(renderedOrder()).toEqual([
      "resumen.dat",
      "graficas.exe",
      "hábitos_hoy",
      "presupuestos.txt",
    ]);
    expect(screen.getByRole("button", { name: "Restaurar resumen.dat" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(screen.queryByText("contenido resumen")).not.toBeInTheDocument();
    expect(screen.getByText("contenido graficas")).toBeInTheDocument();
  });

  it("cada ventana tiene su asa 'Mover {título}'", () => {
    renderBoard({ order: ["graficas", "resumen", "habitos", "presupuestos"], minimized: [] });
    expect(screen.getByRole("button", { name: "Mover graficas.exe" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Mover resumen.dat" })).toBeInTheDocument();
  });

  it("minimizar actualiza al momento y guarda el layout completo", async () => {
    saveLayout.mockResolvedValue({ ok: true });
    renderBoard({ order: ["graficas", "resumen", "habitos", "presupuestos"], minimized: [] });
    fireEvent.click(screen.getByRole("button", { name: "Minimizar resumen.dat" }));
    expect(screen.queryByText("contenido resumen")).not.toBeInTheDocument();
    expect(saveLayout).toHaveBeenCalledWith({
      screen: "inicio",
      order: ["graficas", "resumen", "habitos", "presupuestos", "por_pagar", "vales"],
      minimized: ["resumen"],
    });
    await flush();
    expect(screen.queryByText("contenido resumen")).not.toBeInTheDocument();
  });

  it("reordena con el teclado, guarda y anuncia en español", async () => {
    saveLayout.mockResolvedValue({ ok: true });
    renderBoard({ order: ["graficas", "resumen", "habitos", "presupuestos"], minimized: [] });
    await keyboardMove("graficas.exe", "ArrowDown");
    expect(renderedOrder()).toEqual([
      "resumen.dat",
      "graficas.exe",
      "hábitos_hoy",
      "presupuestos.txt",
    ]);
    expect(saveLayout).toHaveBeenCalledWith({
      screen: "inicio",
      order: ["resumen", "graficas", "habitos", "presupuestos", "por_pagar", "vales"],
      minimized: [],
    });
    expect(screen.getByText("Moviste graficas.exe a la posición 2 de 4")).toBeInTheDocument();
    expect(
      screen.getByText(/Para mover una ventana, presiona espacio o enter/),
    ).toBeInTheDocument();
  });

  it("si saveLayout falla, revierte el orden y avisa en aria-live", async () => {
    saveLayout.mockResolvedValue({ ok: false, error: "No se pudo guardar. Intenta de nuevo." });
    renderBoard({ order: ["graficas", "resumen", "habitos", "presupuestos"], minimized: [] });
    await keyboardMove("graficas.exe", "ArrowDown");
    // Sí se movió y se intentó guardar; al fallar volvió al orden original.
    expect(saveLayout).toHaveBeenCalledWith({
      screen: "inicio",
      order: ["resumen", "graficas", "habitos", "presupuestos", "por_pagar", "vales"],
      minimized: [],
    });
    expect(renderedOrder()).toEqual([
      "graficas.exe",
      "resumen.dat",
      "hábitos_hoy",
      "presupuestos.txt",
    ]);
    const message = screen.getByText("No se guardó el orden");
    expect(message).toHaveAttribute("role", "status");
    expect(message).toHaveAttribute("aria-live", "polite");
  });

  it("si saveLayout lanza (red caída), también revierte", async () => {
    saveLayout.mockRejectedValue(new Error("offline"));
    renderBoard({ order: ["graficas", "resumen", "habitos", "presupuestos"], minimized: [] });
    fireEvent.click(screen.getByRole("button", { name: "Minimizar graficas.exe" }));
    await flush();
    expect(screen.getByText("contenido graficas")).toBeInTheDocument();
    expect(screen.getByText("No se guardó el orden")).toBeInTheDocument();
  });

  it("la falla de un guardado viejo no revierte un cambio más nuevo", async () => {
    const first = deferred();
    const second = deferred();
    saveLayout.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    renderBoard({ order: ["graficas", "resumen", "habitos", "presupuestos"], minimized: [] });
    fireEvent.click(screen.getByRole("button", { name: "Minimizar resumen.dat" }));
    fireEvent.click(screen.getByRole("button", { name: "Minimizar graficas.exe" }));
    await act(async () => first.resolve({ ok: false, error: "x" }));
    expect(screen.queryByText("contenido resumen")).not.toBeInTheDocument();
    expect(screen.queryByText("contenido graficas")).not.toBeInTheDocument();
    expect(screen.queryByText("No se guardó el orden")).not.toBeInTheDocument();
    await act(async () => second.resolve({ ok: true }));
    expect(screen.queryByText("contenido resumen")).not.toBeInTheDocument();
    expect(screen.queryByText("contenido graficas")).not.toBeInTheDocument();
  });

  it("si falla el último guardado, vuelve al último estado guardado con éxito", async () => {
    const first = deferred();
    const second = deferred();
    saveLayout.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    renderBoard({ order: ["graficas", "resumen", "habitos", "presupuestos"], minimized: [] });
    fireEvent.click(screen.getByRole("button", { name: "Minimizar resumen.dat" }));
    fireEvent.click(screen.getByRole("button", { name: "Minimizar graficas.exe" }));
    await act(async () => first.resolve({ ok: true }));
    await act(async () => second.resolve({ ok: false, error: "x" }));
    // resumen quedó guardada minimizada; graficas vuelve a abrirse.
    expect(screen.queryByText("contenido resumen")).not.toBeInTheDocument();
    expect(screen.getByText("contenido graficas")).toBeInTheDocument();
    expect(screen.getByText("No se guardó el orden")).toBeInTheDocument();
  });

  it("no se resetea con nuevas props del servidor (el estado optimista manda)", () => {
    saveLayout.mockResolvedValue({ ok: true });
    const { rerender } = renderBoard({
      order: ["graficas", "resumen", "habitos", "presupuestos", "por_pagar", "vales"],
      minimized: [],
    });
    fireEvent.click(screen.getByRole("button", { name: "Minimizar resumen.dat" }));
    rerender(
      <WindowBoard
        screen="inicio"
        initial={{ order: ["graficas", "resumen", "habitos", "presupuestos"], minimized: [] }}
        titles={TITLES}
        windows={WINDOWS}
      />,
    );
    expect(screen.queryByText("contenido resumen")).not.toBeInTheDocument();
  });

  describe("arrastre táctil desde la barra", () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it("una pulsación larga en la barra arrastra y el clic al soltar no minimiza", () => {
      saveLayout.mockResolvedValue({ ok: true });
      const { container } = renderBoard({
        order: ["graficas", "resumen", "habitos", "presupuestos", "por_pagar", "vales"],
        minimized: [],
      });
      const bar = screen.getByRole("button", { name: "Minimizar resumen.dat" });
      fireEvent.touchStart(bar, { touches: [{ clientX: 10, clientY: 10 }] });
      act(() => {
        vi.advanceTimersByTime(300);
      });
      const item = container.querySelector<HTMLElement>('[data-window-id="resumen"]')!;
      expect(item.style.opacity).toBe("0.45");
      fireEvent.touchEnd(bar, { changedTouches: [{ clientX: 10, clientY: 10 }] });
      // Ya pasó el bloqueo de 50 ms de dnd-kit: el clic lo frena DRAG_CLICK_GUARD_MS.
      act(() => {
        vi.advanceTimersByTime(100);
      });
      fireEvent.click(bar);
      expect(bar).toHaveAttribute("aria-expanded", "true");
      expect(screen.getByText("contenido resumen")).toBeInTheDocument();
      expect(saveLayout).not.toHaveBeenCalled();
    });

    it("un toque corto en la barra minimiza", () => {
      saveLayout.mockResolvedValue({ ok: true });
      renderBoard({ order: ["graficas", "resumen", "habitos", "presupuestos"], minimized: [] });
      const bar = screen.getByRole("button", { name: "Minimizar resumen.dat" });
      fireEvent.touchStart(bar, { touches: [{ clientX: 10, clientY: 10 }] });
      act(() => {
        vi.advanceTimersByTime(100);
      });
      fireEvent.touchEnd(bar, { changedTouches: [{ clientX: 10, clientY: 10 }] });
      fireEvent.click(bar);
      expect(screen.getByRole("button", { name: "Restaurar resumen.dat" })).toHaveAttribute(
        "aria-expanded",
        "false",
      );
      expect(saveLayout).toHaveBeenCalledWith({
        screen: "inicio",
        order: ["graficas", "resumen", "habitos", "presupuestos", "por_pagar", "vales"],
        minimized: ["resumen"],
      });
    });

    it("Space en la barra minimiza y no arrastra", () => {
      saveLayout.mockResolvedValue({ ok: true });
      renderBoard({ order: ["graficas", "resumen", "habitos", "presupuestos"], minimized: [] });
      const bar = screen.getByRole("button", { name: "Minimizar resumen.dat" });
      const handle = screen.getByRole("button", { name: "Mover resumen.dat" });
      bar.focus();
      fireEvent.keyDown(bar, { key: " ", code: "Space" });
      act(() => {
        vi.advanceTimersByTime(50);
      });
      expect(handle).not.toHaveAttribute("aria-pressed", "true");
      // El navegador convierte Space en un clic del botón.
      fireEvent.keyUp(bar, { key: " ", code: "Space" });
      fireEvent.click(bar);
      expect(screen.getByRole("button", { name: "Restaurar resumen.dat" })).toHaveAttribute(
        "aria-expanded",
        "false",
      );
      expect(handle).not.toHaveAttribute("aria-pressed", "true");
    });
  });
});
