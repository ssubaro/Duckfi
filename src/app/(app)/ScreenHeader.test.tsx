import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ScreenHeader } from "./ScreenHeader";

describe("ScreenHeader", () => {
  it("muestra el título y Ajustes, sin el pato", () => {
    render(<ScreenHeader title="Metas" />);
    expect(screen.getByRole("heading", { name: "Metas" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ajustes" })).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "Pato de Duckfi" })).not.toBeInTheDocument();
  });
});
