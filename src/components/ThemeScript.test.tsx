import { afterEach, describe, expect, it } from "vitest";
import { THEME_SCRIPT } from "./ThemeScript";

function run() {
  new Function(THEME_SCRIPT)();
}

afterEach(() => {
  document.cookie = "duckfi_theme=; path=/; max-age=0";
  delete document.documentElement.dataset.theme;
  document.head.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.remove());
});

describe("ThemeScript", () => {
  it("con dark pone data-theme y una sola meta theme-color", () => {
    for (const media of ["(prefers-color-scheme: light)", "(prefers-color-scheme: dark)"]) {
      const m = document.createElement("meta");
      m.name = "theme-color";
      m.media = media;
      document.head.appendChild(m);
    }
    document.cookie = "duckfi_theme=dark; path=/";
    run();
    expect(document.documentElement.dataset.theme).toBe("dark");
    const metas = document.head.querySelectorAll('meta[name="theme-color"]');
    expect(metas).toHaveLength(1);
    expect(metas[0]).toHaveAttribute("content", "#0E1D57");
  });

  it("con light usa #EFEEE9", () => {
    document.cookie = "duckfi_theme=light; path=/";
    run();
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(document.head.querySelector('meta[name="theme-color"]')).toHaveAttribute(
      "content",
      "#EFEEE9",
    );
  });

  it.each(["duckfi_theme=auto; path=/", "duckfi_theme=; path=/; max-age=0"])(
    "con auto o sin cookie (%s) no pone data-theme y deja las metas por prefers-color-scheme",
    (cookie) => {
      document.cookie = cookie;
      run();
      expect(document.documentElement.dataset.theme).toBeUndefined();
      const metas = Array.from(document.head.querySelectorAll('meta[name="theme-color"]'));
      expect(metas.map((m) => [m.getAttribute("content"), m.getAttribute("media")])).toEqual([
        ["#EFEEE9", "(prefers-color-scheme: light)"],
        ["#0E1D57", "(prefers-color-scheme: dark)"],
      ]);
    },
  );
});
