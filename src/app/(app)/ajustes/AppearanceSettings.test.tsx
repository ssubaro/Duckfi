import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const setThemeMock = vi.fn();
const updatePreferencesMock = vi.fn();
vi.mock("@/app/prefs-actions", () => ({ setTheme: (t: string) => setThemeMock(t) }));
vi.mock("./actions", () => ({
  updatePreferences: (i: unknown) => updatePreferencesMock(i),
}));

import { AppearanceSettings } from "./AppearanceSettings";

beforeEach(() => {
  setThemeMock.mockReset().mockResolvedValue({ ok: true });
  updatePreferencesMock.mockReset().mockResolvedValue({ ok: true });
  delete document.documentElement.dataset.theme;
});

describe("AppearanceSettings", () => {
  it("muestra la ventana, los segmentados y el interruptor con el copy del mockup", () => {
    render(<AppearanceSettings theme="auto" defaultPeriod="quincena" privateOnOpen={false} />);
    expect(screen.getByText("apariencia.cfg")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "AUTO" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "QUINCENA" })).toHaveAttribute("aria-checked", "true");
    expect(
      screen.getByRole("switch", { name: "Modo privado al abrir" }),
    ).toHaveAccessibleDescription("Montos ocultos cada vez que entras");
  });

  it("OSCURO aplica data-theme al instante y guarda el tema", async () => {
    render(<AppearanceSettings theme="auto" defaultPeriod="quincena" privateOnOpen={false} />);
    fireEvent.click(screen.getByRole("radio", { name: "OSCURO" }));
    expect(document.documentElement.dataset.theme).toBe("dark");
    await waitFor(() => expect(setThemeMock).toHaveBeenCalledWith("dark"));
  });

  it("AUTO quita data-theme", async () => {
    document.documentElement.dataset.theme = "dark";
    render(<AppearanceSettings theme="dark" defaultPeriod="quincena" privateOnOpen={false} />);
    fireEvent.click(screen.getByRole("radio", { name: "AUTO" }));
    expect(document.documentElement.dataset.theme).toBeUndefined();
    await waitFor(() => expect(setThemeMock).toHaveBeenCalledWith("auto"));
  });

  it("MES y el interruptor llaman updatePreferences", async () => {
    render(<AppearanceSettings theme="auto" defaultPeriod="quincena" privateOnOpen={false} />);
    fireEvent.click(screen.getByRole("radio", { name: "MES" }));
    await waitFor(() =>
      expect(updatePreferencesMock).toHaveBeenCalledWith({ defaultPeriod: "mes" }),
    );
    fireEvent.click(screen.getByRole("switch"));
    await waitFor(() =>
      expect(updatePreferencesMock).toHaveBeenCalledWith({ privateOnOpen: true }),
    );
  });

  it("si falla, revierte y muestra el error", async () => {
    updatePreferencesMock.mockResolvedValue({ ok: false, error: "No se pudo guardar." });
    render(<AppearanceSettings theme="auto" defaultPeriod="quincena" privateOnOpen={false} />);
    fireEvent.click(screen.getByRole("radio", { name: "MES" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo guardar.");
    expect(screen.getByRole("radio", { name: "QUINCENA" })).toHaveAttribute("aria-checked", "true");
  });

  it("si la acción rechaza (red), revierte y muestra el error", async () => {
    updatePreferencesMock.mockRejectedValue(new Error("network"));
    render(<AppearanceSettings theme="auto" defaultPeriod="quincena" privateOnOpen={false} />);
    fireEvent.click(screen.getByRole("radio", { name: "MES" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo guardar");
    expect(screen.getByRole("radio", { name: "QUINCENA" })).toHaveAttribute("aria-checked", "true");
  });
});
