import "server-only";
import { createHash, randomBytes } from "node:crypto";

/**
 * Token del Atajo de iOS: `dfk_` + base64url de 32 bytes aleatorios.
 * Solo se guarda el hash (sha256 hex); el token en claro se muestra una vez.
 */
export function generateCaptureToken(): { token: string; hash: string } {
  const token = `dfk_${randomBytes(32).toString("base64url")}`;
  const hash = createHash("sha256").update(token).digest("hex");
  return { token, hash };
}
