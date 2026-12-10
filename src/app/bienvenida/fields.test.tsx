import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AccountSelect, AmountField, CategorySelect, DayField, StepButton } from "./fields";

describe("AmountField", () => {
  it("tiene etiqueta asociada, inputMode decimal y placeholder", () => {
    render(<AmountField label="Monto por pago" value="" onChange={() => {}} placeholder="7,480" />);
    const input = screen.getByLabelText("Monto por pago");
    expect(input).toHaveAttribute("inputmode", "decimal");
    expect(input).toHaveAttribute("placeholder", "Ej. 7,480");
    expect(input.className).toContain("h-11");
  });

  it("avisa los cambios", async () => {
    const onChange = vi.fn();
    render(<AmountField label="Monto" value="" onChange={onChange} />);
    fireEvent.change(screen.getByLabelText("Monto"), { target: { value: "5" } });
    expect(onChange).toHaveBeenCalledWith("5");
  });
});

describe("DayField", () => {
  it("acepta 1–31", () => {
    render(<DayField label="Día" value="31" onChange={() => {}} />);
    expect(screen.getByLabelText("Día")).not.toHaveAttribute("aria-invalid", "true");
  });

  it.each(["0", "32", "abc", "1.5"])("marca error con %s", (value) => {
    render(<DayField label="Día" value={value} onChange={() => {}} />);
    expect(screen.getByLabelText("Día")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("El día va del 1 al 31")).toBeInTheDocument();
  });

  it("vacío no marca error (aún no lo escribe)", () => {
    render(<DayField label="Día" value="" onChange={() => {}} />);
    expect(screen.getByLabelText("Día")).not.toHaveAttribute("aria-invalid", "true");
  });

  it("respeta un máximo distinto", () => {
    render(<DayField label="Día" value="29" max={28} onChange={() => {}} />);
    expect(screen.getByLabelText("Día")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("El día va del 1 al 28")).toBeInTheDocument();
  });
});

describe("AccountSelect / CategorySelect", () => {
  it("AccountSelect lista solo las cuentas recibidas", () => {
    render(
      <AccountSelect
        label="Cuenta"
        value="a"
        onChange={() => {}}
        accounts={[
          { id: "a", name: "Efectivo" },
          { id: "b", name: "Débito Banco Ejemplo" },
        ]}
      />,
    );
    const select = screen.getByLabelText("Cuenta");
    expect(select.className).toContain("h-11");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Efectivo",
      "Débito Banco Ejemplo",
    ]);
  });

  it("AccountSelect admite opciones extra (cuenta nueva)", async () => {
    const onChange = vi.fn();
    render(
      <AccountSelect
        label="Cuenta"
        value="a"
        onChange={onChange}
        accounts={[{ id: "a", name: "Efectivo" }]}
        extraOptions={[{ value: "new", label: "+ Cuenta de débito nueva" }]}
      />,
    );
    fireEvent.change(screen.getByLabelText("Cuenta"), { target: { value: "new" } });
    expect(onChange).toHaveBeenCalledWith("new");
  });

  it("CategorySelect lista solo los rubros recibidos", () => {
    render(
      <CategorySelect
        label="Rubro"
        value="c"
        onChange={() => {}}
        categories={[{ id: "c", name: "Comida" }]}
      />,
    );
    expect(screen.getByLabelText("Rubro")).toHaveValue("c");
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Comida"]);
  });
});

describe("StepButton", () => {
  it("mide ≥ 44 px y dispara onClick", async () => {
    const onClick = vi.fn();
    render(<StepButton onClick={onClick}>CONFIRMAR</StepButton>);
    const button = screen.getByRole("button", { name: "CONFIRMAR" });
    expect(button.className).toContain("min-h-11");
    expect(button).toHaveAttribute("type", "button");
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("variante secundaria y disabled", () => {
    render(
      <StepButton variant="secondary" disabled>
        OTRA
      </StepButton>,
    );
    expect(screen.getByRole("button", { name: "OTRA" })).toBeDisabled();
  });
});
