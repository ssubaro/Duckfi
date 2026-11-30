import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { EnvBadge } from "./EnvBadge";

describe("EnvBadge", () => {
  it("no renderiza nada en prod", () => {
    const { container } = render(<EnvBadge env="prod" />);
    expect(container).toBeEmptyDOMElement();
  });

  it("muestra QA en qa", () => {
    render(<EnvBadge env="qa" />);
    expect(screen.getByText("QA")).toBeInTheDocument();
  });

  it("por defecto usa NEXT_PUBLIC_APP_ENV (local en pruebas)", () => {
    render(<EnvBadge />);
    expect(screen.getByText("LOCAL")).toBeInTheDocument();
  });
});
