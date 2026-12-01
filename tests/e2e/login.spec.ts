import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { loginAsDemo } from "./auth";

test("sin sesión, una ruta protegida redirige a /login", async ({ page }) => {
  await page.goto("/movimientos");
  await expect(page).toHaveURL(/\/login$/);
});

test("el demo entra y llega a la home; /login redirige a / con sesión", async ({ page }) => {
  await loginAsDemo(page);
  await page.goto("/login");
  await expect(page).toHaveURL(/\/$/);
});

test("3 intentos fallidos bloquean al tercero y siguen bloqueados", async ({ page }) => {
  const email = `bloqueo-${randomUUID()}@duckfi.test`;
  await page.goto("/login");
  const submit = async (n: number) => {
    await page.getByLabel("Correo").fill(email);
    await page.getByLabel("Contraseña").fill(`mala-${n}`);
    await page.getByRole("button", { name: /ENTRAR|BLOQUEADO/ }).click();
  };

  await submit(1);
  await expect(page.locator("#login-error")).toContainText("quedan 2 intentos");
  await submit(2);
  await expect(page.locator("#login-error")).toContainText("quedan 1 intento");
  await submit(3);
  await expect(page.locator("#login-error")).toContainText(/Demasiados intentos/);
  await expect(page.getByRole("button", { name: "BLOQUEADO" })).toBeDisabled();

  // Recarga: el bloqueo es del servidor; el 4.º intento también se rechaza.
  await page.goto("/login");
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña").fill("mala-4");
  await page.getByRole("button", { name: "ENTRAR" }).click();
  await expect(page.locator("#login-error")).toContainText(/Demasiados intentos/);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe en /login sin violaciones serious/critical (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/login");
    await expect(page.getByRole("button", { name: "ENTRAR" })).toBeVisible();
    await expect(page).toHaveTitle(/Duckfi/); // el título llega por streaming
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const blocking = results.violations.filter(
      (v) => v.impact === "serious" || v.impact === "critical",
    );
    expect(blocking.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual([]);
  });
}
