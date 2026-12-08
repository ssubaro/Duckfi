import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ShortcutGuide } from "./ShortcutGuide";
import { SHORTCUT_QUICK_STEPS } from "./guide";

const ENDPOINT = "https://demo.supabase.co/functions/v1/capture";
const ICLOUD = "https://www.icloud.com/shortcuts/0123456789abcdef";

const writeText = vi.fn();
beforeEach(() => {
  writeText.mockReset().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
});

describe("ShortcutGuide", () => {
  it("con enlace: muestra los pasos simples y el botón «Abrir el Atajo» al enlace de iCloud", () => {
    render(<ShortcutGuide shortcutUrl={ICLOUD} endpoint={ENDPOINT} />);
    const steps = screen.getByRole("list", { name: "Pasos para configurar el Atajo" });
    expect(within(steps).getAllByRole("listitem")).toHaveLength(SHORTCUT_QUICK_STEPS.length);
    expect(screen.getByRole("link", { name: "Abrir el Atajo" })).toHaveAttribute("href", ICLOUD);
    expect(screen.queryByText(/todavía no está disponible/)).not.toBeInTheDocument();
  });

  it("sin enlace: avisa que el Atajo listo no está disponible y no muestra el botón", () => {
    render(<ShortcutGuide endpoint={ENDPOINT} />);
    expect(screen.queryByRole("link", { name: "Abrir el Atajo" })).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "El Atajo listo todavía no está disponible. Mientras tanto, usa la configuración manual.",
    );
  });

  it("«Copiar dirección» copia la dirección de Duckfi y lo confirma", async () => {
    render(<ShortcutGuide shortcutUrl={ICLOUD} endpoint={ENDPOINT} />);
    expect(screen.getByText(ENDPOINT)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Copiar dirección" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(ENDPOINT));
    expect(await screen.findByRole("button", { name: "Dirección copiada" })).toBeInTheDocument();
  });

  it("si no se puede copiar, pide copiarla a mano", async () => {
    writeText.mockRejectedValue(new Error("denied"));
    render(<ShortcutGuide shortcutUrl={ICLOUD} endpoint={ENDPOINT} />);
    fireEvent.click(screen.getByRole("button", { name: "Copiar dirección" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "No se pudo copiar. Mantén presionada la dirección y cópiala a mano.",
    );
  });

  it("«Si algo falla» no muestra códigos; la guía manual queda plegada con los detalles", () => {
    const { container } = render(<ShortcutGuide shortcutUrl={ICLOUD} endpoint={ENDPOINT} />);
    const details = container.querySelector("details");
    expect(details).not.toBeNull();
    expect(details).not.toHaveAttribute("open");
    expect(within(details!).getByText("Configuración manual")).toBeInTheDocument();
    expect(within(details!).getByText(/Authorization = Bearer <tu token>/)).toBeInTheDocument();
    expect(within(details!).getByText(/^429:/)).toBeInTheDocument();

    const outside = (container.textContent ?? "").replace(details!.textContent ?? "", "");
    expect(outside).not.toMatch(/\b(401|422|429|500|JSON|POST|idempotency)\b/);
    expect(outside).toContain("«Token inválido»");
  });
});
