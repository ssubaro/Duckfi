import { describe, expect, it } from "vitest";
import { nextFreeColor } from "./categories";

describe("nextFreeColor", () => {
  it("primer color sin usar", () => expect(nextFreeColor([0, 1, 3])).toBe(2));
  it("vacío → 0", () => expect(nextFreeColor([])).toBe(0));
  it("todos usados → el menos usado, el menor en empate", () =>
    expect(nextFreeColor([0, 0, 1, 2, 3, 4, 5, 1])).toBe(2));
  it("ignora índices fuera de 0–5", () => expect(nextFreeColor([7, -1])).toBe(0));
});
