import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const advanceOnboarding = vi.fn();
const finishOnboarding = vi.fn();
vi.mock("./actions", () => ({
  advanceOnboarding: (...a: unknown[]) => advanceOnboarding(...a),
  finishOnboarding: (...a: unknown[]) => finishOnboarding(...a),
}));

import { WelcomeWizard } from "./WelcomeWizard";
import { useWelcome } from "./useWelcome";

function Next({ label }: { label: string }) {
  const { next } = useWelcome();
  return (
    <button type="button" onClick={() => void next()}>
      {`Siguiente ${label}`}
    </button>
  );
}

const views = ["a", "b", "c", "d", "e", "f", "g"].map((l) => (
  <div key={l}>
    <p>{`Vista ${l}`}</p>
    <Next label={l} />
  </div>
));

beforeEach(() => {
  refresh.mockReset();
  advanceOnboarding.mockReset().mockResolvedValue({ ok: true });
  finishOnboarding.mockReset().mockResolvedValue(undefined);
});

describe("WelcomeWizard", () => {
  it("muestra solo la vista del paso inicial, con barra de progreso", () => {
    render(<WelcomeWizard initialStep={0} views={views} />);
    expect(screen.getByText("Vista a")).toBeInTheDocument();
    expect(screen.queryByText("Vista b")).not.toBeInTheDocument();
    const bar = screen.getByRole("progressbar");
    expect(bar).toHaveAttribute("aria-valuenow", "1");
    expect(bar).toHaveAttribute("aria-valuemax", "7");
    expect(screen.getByText("Paso 1 de 7")).toBeInTheDocument();
    expect(screen.getByText("Tus categorías")).toBeInTheDocument();
  });

  it("initialStep = 4 reanuda en el quinto paso", () => {
    render(<WelcomeWizard initialStep={4} views={views} />);
    expect(screen.getByText("Vista e")).toBeInTheDocument();
    expect(screen.getByText("Paso 5 de 7")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "5");
  });

  it("acota un initialStep fuera de rango", () => {
    render(<WelcomeWizard initialStep={99} views={views} />);
    expect(screen.getByText("Vista g")).toBeInTheDocument();
  });

  it("SALTAR mide ≥ 44 px, guarda el paso, refresca y avanza", async () => {
    render(<WelcomeWizard initialStep={0} views={views} />);
    const skip = screen.getByRole("button", { name: "SALTAR" });
    expect(skip.className).toContain("min-h-11");
    fireEvent.click(skip);
    await screen.findByText("Vista b");
    expect(advanceOnboarding).toHaveBeenCalledWith(1);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(advanceOnboarding.mock.invocationCallOrder[0]!).toBeLessThan(
      refresh.mock.invocationCallOrder[0]!,
    );
    expect(screen.getByText("Paso 2 de 7")).toBeInTheDocument();
  });

  it("useWelcome().next() hace lo mismo", async () => {
    render(<WelcomeWizard initialStep={1} views={views} />);
    fireEvent.click(screen.getByRole("button", { name: "Siguiente b" }));
    await screen.findByText("Vista c");
    expect(advanceOnboarding).toHaveBeenCalledWith(2);
    expect(refresh).toHaveBeenCalled();
  });

  it("deshabilita SALTAR mientras corre la acción y no la duplica", async () => {
    let release: (v: { ok: true }) => void = () => {};
    advanceOnboarding.mockReturnValue(new Promise((r) => (release = r)));
    render(<WelcomeWizard initialStep={0} views={views} />);
    const skip = screen.getByRole("button", { name: "SALTAR" });
    fireEvent.click(skip);
    expect(skip).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Siguiente a" }));
    expect(advanceOnboarding).toHaveBeenCalledTimes(1);
    await act(async () => release({ ok: true }));
    await screen.findByText("Vista b");
    expect(screen.getByRole("button", { name: "SALTAR" })).toBeEnabled();
  });

  it("al cambiar de paso mueve el foco al encabezado del paso nuevo", async () => {
    render(<WelcomeWizard initialStep={0} views={views} />);
    expect(screen.getByText("Paso 1 de 7")).not.toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: "SALTAR" }));
    await waitFor(() => expect(screen.getByText("Paso 2 de 7")).toHaveFocus());
  });

  it("si avanzar falla, se queda en el paso y muestra el error", async () => {
    advanceOnboarding.mockResolvedValue({
      ok: false,
      error: "No se pudo guardar. Intenta de nuevo.",
    });
    render(<WelcomeWizard initialStep={0} views={views} />);
    fireEvent.click(screen.getByRole("button", { name: "SALTAR" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se pudo guardar. Intenta de nuevo.",
    );
    expect(screen.getByText("Vista a")).toBeInTheDocument();
    expect(refresh).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "SALTAR" })).toBeEnabled();
  });

  it("el error desaparece al avanzar con éxito", async () => {
    advanceOnboarding.mockResolvedValueOnce({ ok: false, error: "Falló" });
    render(<WelcomeWizard initialStep={0} views={views} />);
    fireEvent.click(screen.getByRole("button", { name: "SALTAR" }));
    await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: "SALTAR" }));
    await screen.findByText("Vista b");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("en el último paso SALTAR y next() terminan la bienvenida", async () => {
    render(<WelcomeWizard initialStep={6} views={views} />);
    fireEvent.click(screen.getByRole("button", { name: "SALTAR" }));
    await waitFor(() => expect(finishOnboarding).toHaveBeenCalledTimes(1));
    expect(advanceOnboarding).not.toHaveBeenCalled();
  });

  it("en el último paso next() llama finishOnboarding", async () => {
    render(<WelcomeWizard initialStep={6} views={views} />);
    fireEvent.click(screen.getByRole("button", { name: "Siguiente g" }));
    await waitFor(() => expect(finishOnboarding).toHaveBeenCalledTimes(1));
    expect(advanceOnboarding).not.toHaveBeenCalled();
  });

  it("si terminar falla muestra el error", async () => {
    finishOnboarding.mockResolvedValue({ ok: false, error: "Sesión expirada. Vuelve a entrar." });
    render(<WelcomeWizard initialStep={6} views={views} />);
    fireEvent.click(screen.getByRole("button", { name: "SALTAR" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Sesión expirada");
  });

  it("el botón se llama TERMINAR solo si el paso lo pide", () => {
    render(<WelcomeWizard initialStep={6} views={views} skipLabels={{ 6: "TERMINAR" }} />);
    expect(screen.getByRole("button", { name: "TERMINAR" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "SALTAR" })).not.toBeInTheDocument();
  });

  it("es pantalla completa: sin navegación", () => {
    render(<WelcomeWizard initialStep={0} views={views} />);
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });

  it("useWelcome fuera del asistente lanza error claro", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Next label="x" />)).toThrow(
      "useWelcome debe usarse dentro de WelcomeWizard",
    );
    spy.mockRestore();
  });
});
