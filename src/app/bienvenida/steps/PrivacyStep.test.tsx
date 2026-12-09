import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const next = vi.fn();
const skip = vi.fn();
vi.mock("../useWelcome", () => ({
  useWelcome: () => ({ step: 5, isLast: false, pending: false, error: null, next, skip }),
}));

const updatePreferences = vi.fn();
vi.mock("../../(app)/ajustes/actions", () => ({
  updatePreferences: (i: unknown) => updatePreferences(i),
}));

import { PrivacyStep } from "./PrivacyStep";

beforeEach(() => {
  next.mockReset().mockResolvedValue(undefined);
  skip.mockReset().mockResolvedValue(undefined);
  updatePreferences.mockReset().mockResolvedValue({ ok: true });
});

describe("PrivacyStep", () => {
  it("pregunta si ocultar los montos al abrir y los botones miden ≥ 44 px", () => {
    render(<PrivacyStep />);
    expect(screen.getByText("¿Ocultar tus montos cada vez que abras la app?")).toBeInTheDocument();
    for (const name of ["SÍ", "NO"]) {
      expect(screen.getByRole("button", { name }).className).toContain("min-h-11");
    }
  });

  it("SÍ guarda privateOnOpen true y avanza", async () => {
    render(<PrivacyStep />);
    fireEvent.click(screen.getByRole("button", { name: "SÍ" }));
    await waitFor(() => expect(next).toHaveBeenCalledTimes(1));
    expect(updatePreferences).toHaveBeenCalledWith({ privateOnOpen: true });
  });

  it("NO guarda privateOnOpen false y avanza", async () => {
    render(<PrivacyStep />);
    fireEvent.click(screen.getByRole("button", { name: "NO" }));
    await waitFor(() => expect(next).toHaveBeenCalledTimes(1));
    expect(updatePreferences).toHaveBeenCalledWith({ privateOnOpen: false });
  });

  it("muestra el error en role=alert y no avanza", async () => {
    updatePreferences.mockResolvedValue({
      ok: false,
      error: "No se pudo guardar. Intenta de nuevo.",
    });
    render(<PrivacyStep />);
    fireEvent.click(screen.getByRole("button", { name: "SÍ" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo guardar");
    expect(next).not.toHaveBeenCalled();
  });

  it("un doble toque guarda una sola vez", async () => {
    render(<PrivacyStep />);
    const yes = screen.getByRole("button", { name: "SÍ" });
    fireEvent.click(yes);
    fireEvent.click(yes);
    await waitFor(() => expect(next).toHaveBeenCalledTimes(1));
    expect(updatePreferences).toHaveBeenCalledTimes(1);
  });
});
