import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import PrivacidadPage from "./page";

describe("Aviso de privacidad", () => {
  it("abre con la promesa al usuario: es suyo y no se vende", () => {
    render(<PrivacidadPage />);
    expect(screen.getByText(/Tu información es tuya/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "No vendemos tu información" })).toBeInTheDocument();
  });

  it("dice con claridad quién puede acceder y qué proveedores la guardan", () => {
    render(<PrivacidadPage />);
    expect(screen.getByText(/administra Duckfi tiene acceso técnico/)).toBeInTheDocument();
    expect(screen.getByText(/Supabase.*Vercel/)).toBeInTheDocument();
  });

  it("explica cómo borrar la cuenta", () => {
    render(<PrivacidadPage />);
    expect(screen.getByRole("heading", { name: "Tú decides cuándo irte" })).toBeInTheDocument();
  });
});
