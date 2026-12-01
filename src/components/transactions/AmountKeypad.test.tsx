import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { AmountKeypad, draftToCents, pressKey } from "./AmountKeypad";

describe("pressKey", () => {
  it("agrega dígitos y reemplaza un 0 inicial", () => {
    expect(pressKey("", "1")).toBe("1");
    expect(pressKey("0", "5")).toBe("5");
    expect(pressKey("14", "5")).toBe("145");
  });
  it("máximo 8 dígitos", () => {
    expect(pressKey("12345678", "9")).toBe("12345678");
    expect(pressKey("123456.7", "8")).toBe("123456.78");
    expect(pressKey("123456.78", "9")).toBe("123456.78");
  });
  it("un solo punto; sin dígitos antepone 0", () => {
    expect(pressKey("", ".")).toBe("0.");
    expect(pressKey("1.5", ".")).toBe("1.5");
  });
  it("máximo 2 decimales", () => {
    expect(pressKey("1.25", "3")).toBe("1.25");
  });
  it("⌫ borra el último carácter", () => {
    expect(pressKey("145", "⌫")).toBe("14");
    expect(pressKey("", "⌫")).toBe("");
  });
});

describe("draftToCents", () => {
  it("convierte el borrador a centavos enteros", () => {
    expect(draftToCents("")).toBe(0);
    expect(draftToCents("145.")).toBe(14500);
    expect(draftToCents("145.5")).toBe(14550);
    expect(draftToCents("0.07")).toBe(7);
  });
});

describe("AmountKeypad", () => {
  function Harness() {
    const [v, setV] = useState("");
    return (
      <>
        <AmountKeypad value={v} onChange={setV} />
        <output>{v}</output>
      </>
    );
  }
  it("renderiza 12 teclas y escribe con ellas", () => {
    render(<Harness />);
    expect(screen.getAllByRole("button")).toHaveLength(12);
    for (const name of ["1", "4", "5", "Punto decimal", "5"]) {
      fireEvent.click(screen.getByRole("button", { name }));
    }
    expect(screen.getByRole("status")).toHaveTextContent("145.5");
    fireEvent.click(screen.getByRole("button", { name: "Borrar dígito" }));
    expect(screen.getByRole("status")).toHaveTextContent("145.");
  });

  it("las teclas usan touch-manipulation (sin retraso por doble toque en iOS)", () => {
    render(<Harness />);
    for (const key of screen.getAllByRole("button")) {
      expect(key).toHaveClass("touch-manipulation");
    }
  });
});
