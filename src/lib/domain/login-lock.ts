export const MAX_LOGIN_ATTEMPTS = 3;

/** "mm:ss" restante hasta `lockedUntil` (mínimo 00:01 mientras siga bloqueado). */
export function formatRemaining(lockedUntil: Date, now: Date = new Date()): string {
  const total = Math.max(1, Math.ceil((lockedUntil.getTime() - now.getTime()) / 1000));
  const mm = String(Math.floor(total / 60)).padStart(2, "0");
  const ss = String(total % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}

export function lockedMessage(lockedUntil: Date, now: Date = new Date()): string {
  return `Demasiados intentos. Intenta de nuevo en ${formatRemaining(lockedUntil, now)}`;
}

export function remainingAttemptsMessage(failures: number): string {
  const left = Math.max(1, MAX_LOGIN_ATTEMPTS - failures);
  const noun = left === 1 ? "intento" : "intentos";
  return `Correo o contraseña incorrectos · quedan ${left} ${noun}`;
}
