import { expect, type Page } from "@playwright/test";

export const DEMO_EMAIL = "demo@duckfi.test";
export const DEMO_PASSWORD = "demo-duckfi-local";

/** Inicia sesión con el usuario demo del seed y espera llegar a la home. */
export async function loginAsDemo(page: Page): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Correo").fill(DEMO_EMAIL);
  await page.getByLabel("Contraseña").fill(DEMO_PASSWORD);
  await page.getByRole("button", { name: "ENTRAR" }).click();
  await expect(page).toHaveURL(/\/$/);
}
