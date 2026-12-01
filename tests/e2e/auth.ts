import { expect, type Page } from "@playwright/test";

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
