import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { InicioBoard, type InicioBoardProps } from "./InicioBoard";

const captured = vi.hoisted(() => ({
  props: null as null | { omit?: readonly string[]; titles: Record<string, string> },
}));

vi.mock("@/components/ui/WindowBoard", () => ({
  WindowBoard: (props: { omit?: readonly string[]; titles: Record<string, string> }) => {
    captured.props = props;
    return null;
  },
}));

function boardProps(over: Partial<InicioBoardProps> = {}): InicioBoardProps {
  return {
    initial: { order: [], minimized: [] },
    charts: {} as InicioBoardProps["charts"],
    kpis: [],
    habits: {} as InicioBoardProps["habits"],
    budgets: {} as InicioBoardProps["budgets"],
    vales: null,
    porPagar: null,
    ...over,
  };
}

beforeEach(() => {
  captured.props = null;
});

describe("InicioBoard · por_pagar", () => {
  it("sin ningún pago programado la ventana se omite", () => {
    render(<InicioBoard {...boardProps({ porPagar: null })} />);
    expect(captured.props?.omit).toContain("por_pagar");
  });

  it("con pagos programados se dibuja y su título es por_pagar.dat", () => {
    render(<InicioBoard {...boardProps({ porPagar: { items: [] } })} />);
    expect(captured.props?.omit).not.toContain("por_pagar");
    expect(captured.props?.titles.por_pagar).toBe("por_pagar.dat");
  });
});
