import { loadEnvConfig } from "@next/env";
import { expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

// Regla: un archivo e2e en serie por cada usuario semilla que muta.
//   - perfil de prefs (theme, periodo, presupuesto, ...) -> ajustes.spec.ts
//   - ui_prefs de prefs (layout de Inicio)              -> inicio.spec.ts
//   - usuario vales (cuenta Vales, solo lectura)        -> vales.spec.ts
//   - usuario pagos (pagos programados; paga y salta)  -> pagos.spec.ts (en serie, solo
//     chromium; tras una corrida hay que re-sembrar el bloque "pagos" de supabase/seeds/e2e.sql)
//   - presupuestos y metas del demo                    -> metas.spec.ts (en serie, solo
//     chromium, con rubros y metas de nombre único que se limpian en finally)
// Dos archivos corren en paralelo: si mutaran lo mismo se pisarían. Fuera de eso el demo es
// de solo lectura (salvo filas propias con nombre único, como habits.spec y catalog.spec).

export const DEMO_EMAIL = "demo@duckfi.test";
export const DEMO_PASSWORD = "demo-duckfi-local";
export const PREFS_EMAIL = "prefs@duckfi.test";
export const PREFS_PASSWORD = "prefs-duckfi-local";

/** Inicia sesión con el usuario demo del seed y espera llegar a la home. */
export async function loginAsDemo(page: Page): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(DEMO_EMAIL);
  await page.getByLabel("Contraseña").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "ENTRAR" }).click();
  await expect(page).toHaveURL(/\/$/);
}

/** Inicia sesión con el usuario prefs (para pruebas que mutan perfil o ui_prefs). */
export async function loginAsPrefs(page: Page): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(PREFS_EMAIL);
  await page.getByLabel("Contraseña").fill(PREFS_PASSWORD);
  await page.getByRole("button", { name: "ENTRAR" }).click();
  await expect(page).toHaveURL(/\/$/);
}

export const VALES_EMAIL = "vales@duckfi.test";
export const VALES_PASSWORD = "prefs-duckfi-local";

/** Inicia sesión con el usuario vales (cuenta Vales; solo lo usa vales.spec.ts, de solo lectura). */
export async function loginAsVales(page: Page): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(VALES_EMAIL);
  await page.getByLabel("Contraseña").fill(VALES_PASSWORD);
  await page.getByRole("button", { name: "ENTRAR" }).click();
  await expect(page).toHaveURL(/\/$/);
}

export const PAGOS_EMAIL = "pagos@duckfi.test";
export const PAGOS_PASSWORD = "prefs-duckfi-local";

/** Inicia sesión con el usuario pagos (pagos programados; lo muta solo pagos.spec.ts). */
export async function loginAsPagos(page: Page): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(PAGOS_EMAIL);
  await page.getByLabel("Contraseña").fill(PAGOS_PASSWORD);
  await page.getByRole("button", { name: "ENTRAR" }).click();
  await expect(page).toHaveURL(/\/$/);
}

// Monto con formato en el HTML/payload RSC: con signo, con miles o con centavos. No usa /$d/
// sobre el documento entero porque el payload RSC tiene referencias como "$1".
export const FORMATTED_AMOUNT = /[−+]\$\d|\$\d{1,3}(?:,\d{3})+|\$\d+\.\d\d/;

/** Cliente de Supabase autenticado como prefs, para restaurar estado desde las pruebas. */
export async function prefsClient() {
  loadEnvConfig(process.cwd());
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "",
    { auth: { persistSession: false } },
  );
  const { data, error } = await supabase.auth.signInWithPassword({
    email: PREFS_EMAIL,
    password: PREFS_PASSWORD,
  });
  if (error || !data.user) throw new Error(`No se pudo entrar como prefs: ${error?.message}`);
  return { supabase, userId: data.user.id };
}
