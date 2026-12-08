import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { GoalChartGeometry } from "./GoalChart";
import { GoalsWindow, type GoalsWindowGoal } from "./GoalsWindow";

const geometry: GoalChartGeometry = {
  hist: "0,116 34,100",
  area: "0,116 0,116 34,100 34,116",
  proj: "34,100 340,40",
  nowX: 34,
  dot: { x: 336, y: 36 },
  startLabel: "SEP 2026",
  targetLabel: "ABR 2027",
};

const goal = (over: Partial<GoalsWindowGoal> = {}): GoalsWindowGoal => ({
  id: "g1",
  name: "Viaje a Oaxaca",
  pctLabel: "35%",
  scenarios: {
    "0": {
      geometry,
      tone: "warn",
      text: "Al ritmo actual llegas en 5 meses, después de abr 2027.",
      ariaLabel: "Viaje a Oaxaca: 35% ahorrado; proyección después de la fecha meta",
    },
    "50000": {
      geometry: { ...geometry, proj: "34,100 300,14", dot: { x: 296, y: 10 } },
      tone: "up",
      text: "Llegas en 4 meses, a tiempo. Con +$500 extra por quincena.",
      ariaLabel: "Viaje a Oaxaca: 35% ahorrado; proyección antes de la fecha meta",
    },
    "100000": {
      geometry: { ...geometry, proj: "34,100 200,14", dot: { x: 196, y: 10 } },
      tone: "up",
      text: "Llegas en 2 meses, a tiempo. Con +$1,000 extra por quincena.",
      ariaLabel: "Viaje a Oaxaca: 35% ahorrado; proyección antes de la fecha meta",
    },
  },
  ...over,
});

describe("GoalsWindow", () => {
  it("es la ventana metas.exe, no minimizable, con el total a la derecha", () => {
    render(<GoalsWindow totalLabel="$■■■■" goals={[goal()]} />);
    expect(screen.getByText("metas.exe")).toBeInTheDocument();
    expect(screen.getByText("$■■■■")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /minimizar/i })).not.toBeInTheDocument();
  });

  it("el selector arranca en +$0 y tiene 3 botones de 44 px", () => {
    render(<GoalsWindow totalLabel="$3,500" goals={[goal()]} />);
    const buttons = ["+$0", "+$500", "+$1,000"].map((name) => screen.getByRole("button", { name }));
    expect(buttons.map((b) => b.getAttribute("aria-pressed"))).toEqual(["true", "false", "false"]);
    expect(buttons.every((b) => b.className.includes("h-11"))).toBe(true);
  });

  it('al elegir "+$500" se mueve aria-pressed y cambia al escenario "50000"', () => {
    render(<GoalsWindow totalLabel="$3,500" goals={[goal()]} />);
    expect(
      screen.getByText("Al ritmo actual llegas en 5 meses, después de abr 2027."),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "+$500" }));
    expect(screen.getByRole("button", { name: "+$500" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "+$0" })).toHaveAttribute("aria-pressed", "false");
    expect(
      screen.getByText("Llegas en 4 meses, a tiempo. Con +$500 extra por quincena."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", {
        name: "Viaje a Oaxaca: 35% ahorrado; proyección antes de la fecha meta",
      }),
    ).toBeInTheDocument();
  });

  it("el extra se comparte entre todas las metas", () => {
    render(
      <GoalsWindow
        totalLabel="$3,500"
        goals={[goal(), goal({ id: "g2", name: "Fondo de emergencia", pctLabel: "62%" })]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "+$1,000" }));
    expect(
      screen.getAllByText("Llegas en 2 meses, a tiempo. Con +$1,000 extra por quincena."),
    ).toHaveLength(2);
  });

  it("un solo aviso aria-live por clic, con el texto de cada meta", () => {
    const { container } = render(
      <GoalsWindow
        totalLabel="$3,500"
        goals={[goal(), goal({ id: "g2", name: "Fondo de emergencia", pctLabel: "62%" })]}
      />,
    );
    const live = container.querySelectorAll("[aria-live]");
    expect(live).toHaveLength(1);
    expect(live[0]).toHaveTextContent(/^$/);
    fireEvent.click(screen.getByRole("button", { name: "+$500" }));
    expect(live[0]).toHaveTextContent(
      "Viaje a Oaxaca: Llegas en 4 meses, a tiempo. Con +$500 extra por quincena. " +
        "Fondo de emergencia: Llegas en 4 meses, a tiempo. Con +$500 extra por quincena.",
    );
  });

  it("la línea de proyección usa --warn si el escenario es tarde", () => {
    const { container } = render(<GoalsWindow totalLabel="$3,500" goals={[goal()]} />);
    const proj = () => container.querySelector('polyline[data-line="proj"]')!;
    expect(proj().getAttribute("stroke")).toBe("var(--warn)");
    fireEvent.click(screen.getByRole("button", { name: "+$500" }));
    expect(proj().getAttribute("stroke")).toBe("var(--up)");
  });

  it("el nombre enlaza a /metas/{id} y el pie a /metas/nueva", () => {
    render(<GoalsWindow totalLabel="$3,500" goals={[goal()]} />);
    const name = screen.getByRole("link", { name: "Viaje a Oaxaca" });
    expect(name).toHaveAttribute("href", "/metas/g1");
    expect(name.className).toContain("min-h-11");
    expect(screen.getByText("35%")).toBeInTheDocument();
    const add = screen.getByRole("link", { name: "+ META" });
    expect(add).toHaveAttribute("href", "/metas/nueva");
    expect(add.className).toContain("border-dashed");
  });

  it("sin metas invita a crear una", () => {
    render(<GoalsWindow totalLabel="$0" goals={[]} />);
    expect(screen.getByText("Aún no tienes metas.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "+ META" })).toHaveAttribute("href", "/metas/nueva");
  });

  it("cada meta es un article con su nombre (bloque para pruebas y lectores)", () => {
    render(<GoalsWindow totalLabel="$3,500" goals={[goal(), goal({ id: "g2", name: "Fondo" })]} />);
    expect(screen.getByRole("article", { name: "Viaje a Oaxaca" })).toHaveTextContent("35%");
    expect(screen.getByRole("article", { name: "Fondo" })).toBeInTheDocument();
  });

  it("con metas archivadas, el pie enlaza a /metas/archivadas con el conteo", () => {
    render(<GoalsWindow totalLabel="$3,500" goals={[goal()]} archivedCount={2} />);
    const link = screen.getByRole("link", { name: "Metas archivadas (2)" });
    expect(link).toHaveAttribute("href", "/metas/archivadas");
    expect(link.className).toContain("min-h-11");
  });

  it("sin metas archivadas no hay enlace (tampoco sin metas activas)", () => {
    const { rerender } = render(<GoalsWindow totalLabel="$3,500" goals={[goal()]} />);
    expect(screen.queryByRole("link", { name: /Metas archivadas/ })).not.toBeInTheDocument();
    rerender(<GoalsWindow totalLabel="$0" goals={[]} archivedCount={1} />);
    expect(screen.getByRole("link", { name: "Metas archivadas (1)" })).toBeInTheDocument();
  });
});
