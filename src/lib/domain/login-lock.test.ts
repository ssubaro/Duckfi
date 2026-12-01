import { describe, expect, it } from "vitest";
import { formatRemaining, lockedMessage, remainingAttemptsMessage } from "./login-lock";

const now = new Date("2026-12-01T12:00:00Z");

describe("login-lock", () => {
  it("formatea mm:ss", () => {
    expect(formatRemaining(new Date(now.getTime() + 15 * 60_000), now)).toBe("15:00");
    expect(formatRemaining(new Date(now.getTime() + 61_500), now)).toBe("01:02");
  });
  it("nunca baja de 00:01", () => {
    expect(formatRemaining(new Date(now.getTime() - 5000), now)).toBe("00:01");
  });
  it("mensaje de bloqueo", () => {
    expect(lockedMessage(new Date(now.getTime() + 900_000), now)).toBe(
      "Demasiados intentos. Intenta de nuevo en 15:00",
    );
  });
  it("intentos restantes con singular", () => {
    expect(remainingAttemptsMessage(1)).toBe("Correo o contraseña incorrectos · quedan 2 intentos");
    expect(remainingAttemptsMessage(2)).toBe("Correo o contraseña incorrectos · quedan 1 intento");
  });
});
