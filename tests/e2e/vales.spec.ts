import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { FORMATTED_AMOUNT, loginAsDemo, loginAsVales } from "./auth";

// Usuario vales@duckfi.test (seed e2e): Débito + cuenta Vales (Comida, Súper, Salidas).
// Cuenta Vales: $2,000 al mes, renueva el día 1. Quincena en curso: sueldo $10,000 e ingreso en vales $2,000 (se ignora); gasto con vales $300 en Comida,
// $150 Comida y $100 Transporte con débito. Presupuestos: Comida $1,000 y Transporte $500.
// Solo lectura: nada de aquí muta datos.

test.describe.configure({ mode: "serial" });

async function openInicio(page: Page): Promise<void> {
  await expect(page.getByRole("heading", { level: 1, name: "DUCKFI" })).toBeVisible();
  await expect(page.getByRole("region", { name: "resumen.dat" })).toBeVisible();
}

test("Inicio: los vales no entran en Ingresos ni Gastos y vales.dat muestra Te quedan", async ({
  page,
}) => {
  await loginAsVales(page);
  await openInicio(page);
  const summary = page.getByRole("region", { name: "resumen.dat" });
  await expect(summary.getByText("$10,000", { exact: true })).toBeVisible();
  await expect(summary.getByText("$250", { exact: true })).toBeVisible();
  await expect(summary).not.toContainText("$12,000");
  await expect(summary).not.toContainText("$550");

  const vales = page.getByRole("region", { name: "vales.dat" });
  await expect(vales).toBeVisible();
  await expect(vales.getByText("Te quedan")).toBeVisible();
  // Monto mensual $2,000 (el ingreso de $2,000 se ignora) menos $300 gastados en el mes de vales.
  await expect(vales.getByText("$1,700 de $2,000", { exact: true })).toBeVisible();
  await expect(vales.getByText(/^Se renuevan el \d{1,2} \w{3}$/)).toBeVisible();
  // Comida: $300 gastados con vales; presupuesto quincenal de $1,000 = $2,000 al mes.
  await expect(vales.getByText("$300 de $2,000", { exact: true })).toBeVisible();
});

test("/metas: Transporte en libres; Comida con VALES y $300 gastado de $1,000", async ({
  page,
}) => {
  await loginAsVales(page);
  await page.goto("/metas");
  const budgets = page.getByRole("region", { name: "presupuestos.txt" });
  await expect(budgets).toBeVisible();
  const comida = budgets.getByRole("listitem").filter({ hasText: "Comida" });
  await expect(comida).toContainText("VALES");
  // 300 de 1,000 = 30% (los montos no salen en /metas; vales.dat de Inicio los muestra).
  await expect(comida).toContainText("30%");
  const transporte = budgets.getByRole("listitem").filter({ hasText: "Transporte" });
  await expect(transporte).toBeVisible();
  await expect(transporte).not.toContainText("VALES");
});

test("/movimientos: la fila de Comida en Vales lleva VALES y los gastos del periodo son $250", async ({
  page,
}) => {
  await loginAsVales(page);
  await page.goto("/movimientos");
  await expect(page.getByRole("heading", { level: 1, name: "Movimientos" })).toBeVisible();
  const rows = page.getByRole("link").filter({ hasText: "VALES" });
  // Depósito (ingreso) y gasto en Comida: ambos son movimientos de la cuenta Vales.
  await expect(rows.filter({ hasText: "Comida" })).toHaveCount(1);
  await expect(rows.filter({ hasText: "Comida" })).toContainText("−$300");
  await expect(page.getByRole("link").filter({ hasText: /Transporte/ })).not.toContainText("VALES");
  const gastos = page.locator("dl > div").filter({ hasText: /^Gastos/ });
  await expect(gastos).toContainText("$250");
  const ingresos = page.locator("dl > div").filter({ hasText: /^Ingresos/ });
  await expect(ingresos).toContainText("$10,000");
});

test("/nuevo: con cuenta Vales y GASTO no aparece Transporte", async ({ page }) => {
  await loginAsVales(page);
  await page.goto("/nuevo");
  const grid = page.getByRole("region", { name: "rubro.sel" });
  await expect(grid.getByRole("button", { name: "Transporte" })).toBeVisible();
  await page.getByRole("button", { name: "Vales", exact: true }).click();
  for (const name of ["Comida", "Súper", "Salidas"]) {
    await expect(grid.getByRole("button", { name })).toBeVisible();
  }
  await expect(grid.getByRole("button", { name: "Transporte" })).toHaveCount(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe sin violaciones serious/critical en Inicio con vales.dat (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await loginAsVales(page);
    await openInicio(page);
    await expect(page.getByRole("region", { name: "vales.dat" })).toBeVisible();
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
  });
}

test("modo privado: vales.dat sin montos en el HTML (solo chromium: cookie Secure)", async ({
  page,
  browserName,
}) => {
  test.skip(browserName !== "chromium", "WebKit descarta cookies Secure en http://localhost");
  await loginAsVales(page);
  await openInicio(page);
  // Control positivo: sin modo privado el HTML trae los montos con formato.
  expect(await (await page.request.get("/")).text()).toMatch(FORMATTED_AMOUNT);

  await page.getByRole("button", { name: "Ocultar montos" }).click();
  await expect(page.getByRole("button", { name: "Mostrar montos" })).toBeVisible();
  const vales = page.getByRole("region", { name: "vales.dat" });
  await expect(vales.getByText("Te quedan")).toBeVisible();
  await expect(vales).toContainText("$■■■■ de $■■■■");
  await expect(vales).not.toContainText(/\$\d/);
  const html = await (await page.request.get("/")).text();
  expect(html).not.toMatch(FORMATTED_AMOUNT);
  expect(html).not.toContain("1,700");
});

test("el demo no tiene cuenta Vales: Inicio sin vales.dat", async ({ page }) => {
  await loginAsDemo(page);
  await openInicio(page);
  await expect(page.getByRole("region", { name: "vales.dat" })).toHaveCount(0);
});
