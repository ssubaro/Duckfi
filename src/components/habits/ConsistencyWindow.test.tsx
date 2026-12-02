import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { heatmap } from "@/lib/domain/habits";
import { ConsistencyWindow } from "./ConsistencyWindow";

describe("ConsistencyWindow", () => {
  it("constancia.exe con el % en la barra y el heatmap completo", () => {
    const heat = heatmap([{ id: "h", createdOn: "2026-10-01" }], [], "2026-11-30");
    render(<ConsistencyWindow {...heat} today="2026-11-30" />);
    const region = screen.getByRole("region", { name: "constancia.exe" });
    expect(region).toHaveTextContent("constancia.exe0%");
    expect(screen.getByText("SEP → NOV")).toBeInTheDocument();
    // Sin minimizar: la barra no es un botón.
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("sin datos: — en la barra", () => {
    render(<ConsistencyWindow cells={[]} pct={null} today="2026-11-30" />);
    expect(screen.getByRole("region", { name: "constancia.exe" })).toHaveTextContent(
      "constancia.exe—",
    );
  });
});
