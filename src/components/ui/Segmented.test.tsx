import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Segmented } from "./Segmented";

const options = [
  { value: "quincena", label: "Quincena" },
  { value: "mes", label: "Mes" },
];

describe("Segmented", () => {
  it("es un radiogroup con aria-checked en la opción elegida", () => {
    render(<Segmented name="Periodo" options={options} value="mes" onChange={() => {}} />);
    expect(screen.getByRole("radiogroup", { name: "Periodo" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Mes" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: "Quincena" })).toHaveAttribute(
      "aria-checked",
      "false",
    );
  });

  it("las flechas cambian la opción", () => {
    const onChange = vi.fn();
    render(<Segmented name="Periodo" options={options} value="quincena" onChange={onChange} />);
    fireEvent.keyDown(screen.getByRole("radio", { name: "Quincena" }), { key: "ArrowRight" });
    expect(onChange).toHaveBeenCalledWith("mes");
  });

  it("las flechas dan la vuelta entre extremos", () => {
    const onChange = vi.fn();
    render(<Segmented name="Periodo" options={options} value="quincena" onChange={onChange} />);
    fireEvent.keyDown(screen.getByRole("radio", { name: "Quincena" }), { key: "ArrowLeft" });
    expect(onChange).toHaveBeenCalledWith("mes");
  });

  it("clic en una opción llama onChange", () => {
    const onChange = vi.fn();
    render(<Segmented name="Periodo" options={options} value="quincena" onChange={onChange} />);
    fireEvent.click(screen.getByRole("radio", { name: "Mes" }));
    expect(onChange).toHaveBeenCalledWith("mes");
  });

  it("con hrefFor renderiza enlaces con aria-current", () => {
    render(
      <Segmented
        name="Periodo"
        options={options}
        value="mes"
        hrefFor={(v) => `/movimientos?p=${v}`}
      />,
    );
    expect(screen.getByRole("link", { name: "Mes" })).toHaveAttribute("aria-current", "true");
    expect(screen.getByRole("link", { name: "Quincena" })).toHaveAttribute(
      "href",
      "/movimientos?p=quincena",
    );
  });

  it("con hrefs (serializable) también renderiza enlaces", () => {
    render(
      <Segmented
        name="Periodo"
        options={options}
        value="mes"
        hrefs={{ quincena: "/a", mes: "/b" }}
      />,
    );
    expect(screen.getByRole("link", { name: "Quincena" })).toHaveAttribute("href", "/a");
  });
});
