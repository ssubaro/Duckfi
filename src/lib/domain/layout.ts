// Ventanas de Inicio, en el orden por defecto (mockup DashRetro: h, g, r, b). Las fases siguientes
// agregan las suyas aquí. por_pagar va segunda; los layouts guardados la reciben al final.
export const INICIO_WINDOWS = [
  "habitos",
  "por_pagar",
  "graficas",
  "resumen",
  "presupuestos",
  "vales",
] as const;
export type WindowId = (typeof INICIO_WINDOWS)[number];

export interface Layout {
  order: string[];
  minimized: string[];
}

function unique(ids: readonly string[]): string[] {
  return [...new Set(ids)];
}

/** Quita ids desconocidos y duplicados, agrega al final las ventanas nuevas y deja minimized dentro de order. */
export function normalizeLayout(saved: Layout | null, known: readonly string[]): Layout {
  const knownSet = new Set(known);
  const order = unique((saved?.order ?? []).filter((id) => knownSet.has(id)));
  for (const id of known) if (!order.includes(id)) order.push(id);
  const orderSet = new Set(order);
  const minimized = unique((saved?.minimized ?? []).filter((id) => orderSet.has(id)));
  return { order, minimized };
}

/** Saca `from` y lo inserta en la posición que tenía `to`. No muta la entrada. */
export function moveWindow(order: string[], from: string, to: string): string[] {
  const fromIndex = order.indexOf(from);
  const toIndex = order.indexOf(to);
  if (fromIndex === -1 || toIndex === -1 || fromIndex === toIndex) return [...order];
  const next = [...order];
  next.splice(fromIndex, 1);
  next.splice(toIndex, 0, from);
  return next;
}
