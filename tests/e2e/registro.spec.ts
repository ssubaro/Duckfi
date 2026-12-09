import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

// Crea usuarios nuevos con correo único (quedan en la BD local hasta el próximo db:reset).
const LOCAL_INVITE_CODE = "DUCKFI-LOCAL";

async function fillRegister(page: Page, code: string) {
  await page.goto("/registro");
  await page.getByLabel("Nombre").fill("Ana");
  await page.getByLabel("Correo").fill(`e2e-registro-${randomUUID()}@duckfi.test`);
  await page.getByLabel("Contraseña").fill(`pw-${randomUUID()}`);
  await page.getByLabel("Código de invitación").fill(code);
  await page.getByRole("checkbox", { name: /aviso de privacidad/ }).check();
  await page.getByRole("button", { name: "CREAR CUENTA" }).click();
}

test("registro con código válido llega a la bienvenida; saltarla deja los datos iniciales", async ({
  page,
}) => {
  await fillRegister(page, LOCAL_INVITE_CODE);
  await expect(page).toHaveURL(/\/bienvenida$/);
  for (let step = 1; step <= 7; step++) {
    await expect(page.getByText(`Paso ${step} de 7`)).toBeVisible();
    await page.getByRole("button", { name: "SALTAR" }).click();
  }
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/nuevo");
  await expect(page.getByRole("button", { name: "Comida", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Otros", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /GUARDAR EN COMIDA · EFECTIVO/ })).toBeVisible();
});

test("código inválido muestra el error y no sale de /registro", async ({ page }) => {
  await fillRegister(page, "NO-EXISTE");
  await expect(page.locator("#register-error")).toHaveText("El código de invitación no es válido");
  await expect(page).toHaveURL(/\/registro$/);
});

test("login enlaza al registro y /privacidad abre sin sesión", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("link", { name: "Crea tu cuenta" }).click();
  await expect(page).toHaveURL(/\/registro$/);
  await page.getByRole("link", { name: "aviso de privacidad" }).click();
  await expect(page.getByRole("heading", { name: "Aviso de privacidad" })).toBeVisible();
});

for (const colorScheme of ["light", "dark"] as const) {
  for (const path of ["/registro", "/privacidad"]) {
    test(`axe sin violaciones serious/critical en ${path} (${colorScheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto(path);
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      const blocking = results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      );
      expect(blocking.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual([]);
    });
  }
}
