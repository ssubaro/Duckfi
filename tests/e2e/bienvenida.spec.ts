import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { loginAsDemo } from "./auth";

// Cada prueba registra un usuario nuevo con correo único (quedan en la BD local hasta el próximo
// db:reset). En serie: son flujos largos y el registro comparte el código de invitación local.
test.describe.configure({ mode: "serial" });

const LOCAL_INVITE_CODE = "DUCKFI-LOCAL";

async function register(page: Page): Promise<void> {
  await page.goto("/registro");
  await page.getByLabel("Nombre").fill("Ana");
  await page.getByLabel("Correo").fill(`e2e-bienvenida-${randomUUID()}@duckfi.test`);
  await page.getByLabel("Contraseña").fill(`pw-${randomUUID()}`);
  await page.getByLabel("Código de invitación").fill(LOCAL_INVITE_CODE);
  await page.getByRole("checkbox", { name: /aviso de privacidad/ }).check();
  await page.getByRole("button", { name: "CREAR CUENTA" }).click();
  await expect(page).toHaveURL(/\/bienvenida$/);
  await expect(page.getByText("Paso 1 de 7")).toBeVisible();
}

/** Día del mes de hoy + 2 (si pasa de 28, se da la vuelta: sigue dentro de los próximos 7 días). */
function dayInTwoDays(): string {
  const d = new Date().getDate() + 2;
  return String(d > 28 ? d - 28 : d);
}

async function skipStep(page: Page, step: number): Promise<void> {
  await expect(page.getByText(`Paso ${step} de 7`)).toBeVisible();
  await page.getByRole("button", { name: "SALTAR" }).click();
}

async function saveSalary(page: Page): Promise<void> {
  await expect(page.getByText("Paso 2 de 7")).toBeVisible();
  await page.getByLabel("¿Cuánto ganas al mes?").fill("17400");
  await page.getByRole("radio", { name: "Cada quincena (15 y último)" }).click();
  await page.getByRole("radio", { name: "Automático" }).click();
  await page.getByRole("button", { name: "GUARDAR SUELDO" }).click();
}

async function expectNoBlocking(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  const blocking = results.violations.filter(
    (v) => v.impact === "serious" || v.impact === "critical",
  );
  expect(
    blocking.map((v) => ({
      id: v.id,
      nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })),
    })),
  ).toEqual([]);
}

test("flujo completo: de registro a Inicio con Por pagar y Disponible hoy descontado", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await register(page);

  // 1. Categorías: Hogar y familia, quitar un rubro, renombrar otro y agregar dos (7 en total).
  await page.getByRole("radio", { name: "Hogar y familia" }).click();
  await page.getByRole("button", { name: "Quitar Casa" }).click();
  await page.getByLabel("Rubro de gasto 3").fill("Escuela");
  for (const [n, name] of [
    [6, "Mascotas"],
    [7, "Gimnasio"],
  ] as const) {
    await page.getByRole("button", { name: "+ Agregar rubro de gasto" }).click();
    await page.getByLabel(`Rubro de gasto ${n}`).fill(name);
  }
  await page.getByRole("button", { name: "CONFIRMAR" }).click();

  // 2. Sueldo $17,400 al mes, quincenal automático.
  await saveSalary(page);

  // 3. Vales $1,130, día 17.
  await expect(page.getByText("Paso 3 de 7")).toBeVisible();
  await page.getByRole("button", { name: "SÍ" }).click();
  await page.getByLabel("Monto mensual").fill("1130");
  await page.getByLabel("Día de renovación").fill("17");
  await page.getByRole("button", { name: "GUARDAR VALES" }).click();

  // 4. MSI: total $12,000, 12 meses, 3 pagados, día = hoy + 2.
  await expect(page.getByText("Paso 4 de 7")).toBeVisible();
  await page.getByRole("button", { name: "SÍ" }).click();
  await page.getByLabel("¿Qué compraste?").fill("Pantalla");
  await page.getByLabel("Total de la compra").fill("12000");
  await page.getByLabel("Meses", { exact: true }).fill("12");
  await page.getByLabel("Pagos ya hechos").fill("3");
  await page.getByLabel("Día de pago").fill(dayInTwoDays());
  await page.getByRole("button", { name: "GUARDAR COMPRA" }).click();
  await expect(page.getByText("Pago 4 de 12")).toBeVisible();
  await page.getByRole("button", { name: "LISTO" }).click();

  // 5. Suscripción: Netflix $199, día = hoy + 2.
  await expect(page.getByText("Paso 5 de 7")).toBeVisible();
  await page.getByRole("button", { name: "Agregar Netflix" }).click();
  await page.getByLabel("Monto", { exact: true }).fill("199");
  await page.getByLabel("Día de cobro").fill(dayInTwoDays());
  await page.getByRole("button", { name: "GUARDAR", exact: true }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "Netflix" })).toBeVisible();
  await page.getByRole("button", { name: "LISTO" }).click();

  // 6. Privacidad: NO.
  await expect(page.getByText("Paso 6 de 7")).toBeVisible();
  await page.getByRole("button", { name: "NO", exact: true }).click();

  // 7. Presupuesto sugerido: 17,400 × 0.9 / 2 = 7,830 → 7,800.
  await expect(page.getByText("Paso 7 de 7")).toBeVisible();
  await expect(page.getByLabel("Presupuesto por quincena")).toHaveValue("10800");
  await page.getByRole("button", { name: "TERMINAR" }).click();

  // Inicio: Por pagar con Netflix y el MSI; Disponible hoy con monto.
  await expect(page).toHaveURL(/\/$/);
  const porPagar = page.getByRole("region", { name: "por_pagar.dat" });
  await expect(porPagar).toBeVisible();
  await expect(porPagar.getByRole("listitem").filter({ hasText: "Netflix" })).toBeVisible();
  await expect(porPagar.getByRole("listitem").filter({ hasText: "Pantalla" })).toBeVisible();
  const available = page
    .getByText("Disponible hoy", { exact: true })
    .locator("xpath=following-sibling::p[1]");
  await expect(available).toHaveText(/\$\d/);

  // Pagos programados.
  await page.goto("/ajustes/pagos");
  await expect(page.getByRole("region", { name: "Ingresos" })).toContainText("Sueldo");
  await expect(page.getByRole("region", { name: "Suscripciones" })).toContainText("Netflix");
  const msi = page.getByRole("region", { name: "Meses sin intereses" });
  await expect(msi).toContainText("Pantalla");
  await expect(msi).toContainText("Pago 4 de 12");

  // La bienvenida ya no se repite.
  await page.goto("/bienvenida");
  await expect(page).toHaveURL(/\/$/);
});

test("saltar todo: Inicio, rubros por defecto, sin pagos y sin presupuesto", async ({ page }) => {
  await register(page);
  for (let step = 1; step <= 7; step++) await skipStep(page, step);
  await expect(page).toHaveURL(/\/$/);

  await page.goto("/nuevo");
  await expect(page.getByRole("button", { name: "Comida", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Otros", exact: true })).toBeVisible();

  await page.goto("/ajustes/pagos");
  await expect(page.getByRole("heading", { level: 1, name: "Pagos programados" })).toBeVisible();
  await expect(page.getByRole("listitem")).toHaveCount(0);

  await page.goto("/ajustes");
  await expect(page.getByLabel("Presupuesto por quincena")).toHaveValue("");
});

test("reanuda en el paso donde se quedó y no duplica el sueldo", async ({ page }) => {
  await register(page);
  await page.getByRole("button", { name: "CONFIRMAR" }).click();
  await saveSalary(page);
  await expect(page.getByText("Paso 3 de 7")).toBeVisible();

  await page.reload();
  await expect(page.getByText("Paso 3 de 7")).toBeVisible();

  for (let step = 3; step <= 7; step++) await skipStep(page, step);
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/ajustes/pagos");
  await expect(
    page.getByRole("region", { name: "Ingresos" }).getByRole("listitem").filter({
      hasText: "Sueldo",
    }),
  ).toHaveCount(1);
});

test("guardia: sin terminar todo va a /bienvenida; sin sesión a /login; demo a /", async ({
  page,
  browser,
}) => {
  await register(page);
  for (const path of ["/nuevo", "/movimientos", "/ajustes"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/bienvenida$/);
  }

  const anon = await browser.newContext();
  const anonPage = await anon.newPage();
  await anonPage.goto("http://localhost:3000/bienvenida");
  await expect(anonPage).toHaveURL(/\/login/);
  await anon.close();

  await page.context().clearCookies();
  await loginAsDemo(page);
  await page.goto("/bienvenida");
  await expect(page).toHaveURL(/\/$/);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe y touch targets en pasos 1 y 2 (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await register(page);
    await expectNoBlocking(page);
    for (const name of ["SALTAR", "CONFIRMAR"]) {
      const box = await page.getByRole("button", { name, exact: true }).boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    }

    await page.getByRole("button", { name: "CONFIRMAR" }).click();
    await expect(page.getByText("Paso 2 de 7")).toBeVisible();
    await expectNoBlocking(page);
  });
}
