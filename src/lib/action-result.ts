/** Resultado común de las Server Actions que se llaman desde el cliente. */
export type ActionResult = { ok: true } | { ok: false; error: string };
