import { render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ThemeSync } from "./ThemeSync";

afterEach(() => {
  document.cookie = "duckfi_theme=; path=/; max-age=0";
  delete document.documentElement.dataset.theme;
});

describe("ThemeSync", () => {
  it("sin cookie (dispositivo nuevo) escribe la del perfil y aplica data-theme", () => {
    render(<ThemeSync theme="dark" />);
    expect(document.cookie).toContain("duckfi_theme=dark");
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("si la cookie coincide no toca el documento", () => {
    document.cookie = "duckfi_theme=light; path=/";
    render(<ThemeSync theme="light" />);
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it("perfil en auto quita data-theme", () => {
    document.cookie = "duckfi_theme=dark; path=/";
    document.documentElement.dataset.theme = "dark";
    render(<ThemeSync theme="auto" />);
    expect(document.documentElement.dataset.theme).toBeUndefined();
    expect(document.cookie).toContain("duckfi_theme=auto");
  });
});
