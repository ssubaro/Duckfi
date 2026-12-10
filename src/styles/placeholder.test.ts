import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync("src/styles/tokens.css", "utf8");
const [light = "", ...dark] = css.split(
  /\[data-theme="dark"\] \{|@media \(prefers-color-scheme: dark\)/,
);
// El primer trozo trae el comentario y el tema claro; los otros dos, el oscuro.
const themes = [light, ...dark];

function token(block: string, name: string): string {
  const hex = new RegExp(`--${name}: (#[0-9a-f]{6});`).exec(block)?.[1];
  if (!hex) throw new Error(`falta --${name}`);
  return hex;
}

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("color de los ejemplos en los campos (--placeholder)", () => {
  it("está en los tres bloques de tema", () => {
    expect(themes).toHaveLength(3);
  });

  it.each(themes.map((t, i) => [i, t] as const))(
    "tema %i: se lee y no parece texto escrito",
    (_i, t) => {
      const placeholder = token(t, "placeholder");
      for (const bg of ["surface", "bg"]) {
        expect(contrast(placeholder, token(t, bg))).toBeGreaterThanOrEqual(4.5);
      }
      // Muy distinto del texto escrito (--ink) y más tenue que --muted.
      expect(contrast(placeholder, token(t, "ink"))).toBeGreaterThanOrEqual(2.8);
      expect(contrast(placeholder, token(t, "surface"))).toBeLessThan(
        contrast(token(t, "muted"), token(t, "surface")),
      );
    },
  );
});
