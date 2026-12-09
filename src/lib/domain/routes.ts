/** Solo sin sesión: con sesión llevan a Inicio. */
const GUEST_ONLY = new Set(["/login", "/registro"]);
/** Con y sin sesión. */
const PUBLIC = new Set(["/privacidad"]);

/** Qué hace el proxy con una ruta: dejar pasar o redirigir. */
export function routeAccess(pathname: string, isLoggedIn: boolean): "allow" | "/login" | "/" {
  if (PUBLIC.has(pathname)) return "allow";
  if (GUEST_ONLY.has(pathname)) return isLoggedIn ? "/" : "allow";
  return isLoggedIn ? "allow" : "/login";
}
