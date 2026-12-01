import { describe, expect, it } from "vitest";
import { SHORTCUT_STEPS, SHORTCUT_TROUBLESHOOTING } from "./guide";

describe("guía del Atajo", () => {
  const steps = SHORTCUT_STEPS.join("\n");
  const help = SHORTCUT_TROUBLESHOOTING.join("\n");

  it("la idempotency_key cambia en cada ejecución: fecha ISO 8601 con segundos + número aleatorio", () => {
    expect(steps).toContain("Fecha actual");
    expect(steps).toContain("ISO 8601");
    expect(steps).toContain("segundos");
    expect(steps).toContain("Número aleatorio");
    expect(steps).toContain("999999999");
  });

  it("no prescribe un UUID ni un texto fijo como clave", () => {
    expect(steps).not.toMatch(/UUID/i);
    expect(steps).toContain("No uses un texto fijo");
  });

  it("incluye la petición completa y la asignación al Botón de Acción", () => {
    expect(steps).toContain("POST");
    expect(steps).toContain("Authorization = Bearer <tu token>");
    expect(steps).toMatch(/amount.*category.*idempotency_key/s);
    expect(steps).toContain("Botón de Acción");
  });

  it("ante 500 o sin conexión pide revisar MOVS › iPhone antes de reintentar", () => {
    expect(help).toContain(
      "500 o sin conexión: antes de volver a ejecutar el Atajo revisa MOVS › filtro iPhone",
    );
    expect(help).not.toContain("evita registrar dos veces");
  });

  it("explica el aviso «Ya registrado»", () => {
    expect(help).toContain("«✓ Ya registrado: …»");
  });
});
