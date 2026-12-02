import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const setTheme = vi.fn(async (theme: string) => ({ ok: theme !== "" }));
vi.mock("@/app/prefs-actions", () => ({ setTheme: (t: string) => setTheme(t) }));

import { ThemeButton } from "./ThemeButton";

function mockMatchMedia(dark: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: dark && query.includes("dark"),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
}

afterEach(() => {
  delete document.documentElement.dataset.theme;
  document.head.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.remove());
  setTheme.mockClear();
});

describe("ThemeButton", () => {
  it("en oscuro ofrece 'Cambiar a modo claro'", () => {
    mockMatchMedia(false);
    render(<ThemeButton effective="dark" />);
    expect(screen.getByRole("button", { name: "Cambiar a modo claro" })).toBeInTheDocument();
  });

  it("en claro ofrece 'Cambiar a modo oscuro'", () => {
    mockMatchMedia(false);
    render(<ThemeButton effective="light" />);
    expect(screen.getByRole("button", { name: "Cambiar a modo oscuro" })).toBeInTheDocument();
  });

  it("sin prop toma data-theme del documento", () => {
    mockMatchMedia(false);
    document.documentElement.dataset.theme = "dark";
    render(<ThemeButton />);
    expect(screen.getByRole("button", { name: "Cambiar a modo claro" })).toBeInTheDocument();
  });

  it("en automático toma matchMedia", () => {
    mockMatchMedia(true);
    render(<ThemeButton />);
    expect(screen.getByRole("button", { name: "Cambiar a modo claro" })).toBeInTheDocument();
  });

  it("al pulsar fija el tema contrario de forma explícita y lo aplica", async () => {
    mockMatchMedia(false);
    render(<ThemeButton />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Cambiar a modo oscuro" }));
    });
    expect(setTheme).toHaveBeenCalledWith("dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
    const metas = document.head.querySelectorAll('meta[name="theme-color"]');
    expect(metas).toHaveLength(1);
    expect(metas[0]).toHaveAttribute("content", "#0E1D57");
    expect(document.cookie).toContain("duckfi_theme=dark");
  });
});
