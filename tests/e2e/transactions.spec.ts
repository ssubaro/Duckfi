import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { periodContaining, shiftPeriod, todayLocal } from "../../src/lib/domain/period";
import { loginAsDemo } from "./auth";

// Mes anterior al actual: siempre cae dentro de la ventana de 6 meses del seed (no fijar fechas).
const PREV_MONTH = shiftPeriod(periodContaining(todayLocal(), "mes"), -1).start;

function unique(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
}

async function openNew(page: Page): Promise<void> {
  await page.goto("/nuevo");
  await expect(page.getByRole("button", { name: /^GUARDAR EN/ })).toBeVisible();
  await page.waitForLoadState("networkidle"); // hidratado: las teclas ya responden
}

async function typeAmount(page: Page, keys: string[]): Promise<void> {
  for (const key of keys) {
    const name = key === "." ? "Punto decimal" : key;
    await page.getByRole("button", { name, exact: true }).click();
  }
}

test("capturar, editar y borrar un gasto", async ({ page }) => {
  await loginAsDemo(page);
  const note = unique("e2e");

  // Alta: 145.50 en Comida (primer rubro de gasto del seed), cuenta del perfil.
  await openNew(page);
  await typeAmount(page, ["1", "4", "5", ".", "5", "0"]);
  await expect(page.locator("[data-testid=amount-display]:visible")).toHaveText("−$145.50");
  await page.getByRole("button", { name: "Comida", exact: true }).click();
  await page.getByLabel("Nota").fill(note);
  await page.getByRole("button", { name: /^GUARDAR EN COMIDA · / }).click();

  await expect(page).toHaveURL(/\/movimientos\?period=\d{4}-\d{2}-\d{2}$/);
  const row = page.getByRole("link").filter({ hasText: note });
  await expect(row).toContainText("−$145.50");

  // Edición: 150.
  await row.click();
  await expect(page).toHaveURL(/\/movimientos\/[0-9a-f-]{36}$/);
  await expect(page.locator("[data-testid=amount-display]:visible")).toHaveText("−$145.50");
  await page.waitForLoadState("networkidle");
  for (let i = 0; i < 6; i++) await page.getByRole("button", { name: "Borrar dígito" }).click();
  await typeAmount(page, ["1", "5", "0"]);
  await page.getByRole("button", { name: /^GUARDAR EN/ }).click();
  await expect(page).toHaveURL(/\/movimientos\?period=/);
  const edited = page.getByRole("link").filter({ hasText: note });
  await expect(edited).toContainText("−$150");
  await expect(edited).not.toContainText("145.50");

  // Borrado en dos pasos.
  await edited.click();
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Borrar", exact: true }).click();
  await page.getByRole("button", { name: "Confirmar borrado" }).click();
  await expect(page).toHaveURL(/\/movimientos\?period=/);
  await expect(page.getByRole("link").filter({ hasText: note })).toHaveCount(0);
});

test("un monto en 0 muestra el error y no guarda", async ({ page }) => {
  await loginAsDemo(page);
  await openNew(page);
  await page.getByRole("button", { name: /^GUARDAR EN/ }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Escribe un monto mayor a 0" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/nuevo$/);
});

test("Ingreso cambia el signo y la lista de rubros", async ({ page }) => {
  await loginAsDemo(page);
  await openNew(page);
  await page.getByRole("radio", { name: "INGRESO" }).click();
  await typeAmount(page, ["9"]);
  await expect(page.locator("[data-testid=amount-display]:visible")).toHaveText("+$9");
  const grid = page.getByRole("region", { name: "rubro.sel" });
  await expect(grid.getByRole("button", { name: "Sueldo" })).toBeVisible();
  await expect(grid.getByRole("button", { name: "Comida" })).toHaveCount(0);
});

test("un rubro archivado no aparece en la rejilla de /nuevo", async ({ page }) => {
  await loginAsDemo(page);
  const name = unique("Arch");
  await page.goto("/ajustes/rubros");
  await expect(page.getByRole("heading", { level: 1, name: "Rubros" })).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "+ RUBRO" }).click();
  await page.getByLabel("Nombre").fill(name);
  await page.getByRole("button", { name: "Crear rubro" }).click();
  await expect(page.getByRole("region", { name: "Gastos" }).getByText(name)).toBeVisible();

  await openNew(page);
  const grid = page.getByRole("region", { name: "rubro.sel" });
  await expect(grid.getByRole("button", { name })).toBeVisible();

  await page.goto("/ajustes/rubros");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: `Archivar ${name}` }).click();
  await expect(page.getByRole("region", { name: "Archivados" }).getByText(name)).toBeVisible();

  await openNew(page);
  await expect(grid.getByRole("button", { name: "Comida" })).toBeVisible();
  await expect(grid.getByRole("button", { name })).toHaveCount(0);
});

test("los controles de /nuevo miden al menos 44 px", async ({ page }) => {
  await loginAsDemo(page);
  await openNew(page);
  const controls = [
    ...(await page.getByRole("button").all()),
    ...(await page.getByRole("link").all()),
  ];
  for (const el of controls) {
    const name = (await el.getAttribute("aria-label")) ?? (await el.innerText());
    const box = await el.boundingBox();
    if (!box) continue; // sin caja (insignia de ambiente, etc.)
    expect(box.height, name).toBeGreaterThanOrEqual(43.5);
  }
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe sin violaciones serious/critical en /nuevo (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await loginAsDemo(page);
    await openNew(page);
    for (const withDatePicker of [false, true]) {
      if (withDatePicker) {
        await page.getByRole("button", { name: /▾/ }).click();
        await expect(page.getByLabel("Fecha y hora")).toBeVisible();
      }
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      const blocking = results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      );
      expect(
        blocking.map((v) => ({
          withDatePicker,
          id: v.id,
          nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })),
        })),
      ).toEqual([]);
    }
  });
}

test("al volver a /nuevo desde la app el formulario está limpio", async ({ page }) => {
  await loginAsDemo(page);
  await openNew(page);
  await typeAmount(page, ["7"]);
  await page.getByLabel("Nota").fill("nota vieja");
  await page.getByRole("link", { name: "Cerrar" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole("navigation").getByRole("link", { name: "Nuevo movimiento" }).click();
  await expect(page).toHaveURL(/\/nuevo$/);
  await expect(page.locator("[data-testid=amount-display]:visible")).toHaveText("−$0");
  await expect(page.locator("input[aria-label=Nota]:visible")).toHaveValue("");
});

test("un periodo atrás muestra PERIODO CERRADO y el actual no", async ({ page }) => {
  await loginAsDemo(page);
  await page.goto("/movimientos");
  await expect(page.getByRole("heading", { level: 1, name: "Movimientos" })).toBeVisible();
  await expect(page.getByText("PERIODO CERRADO")).toHaveCount(0);
  await expect(page.getByLabel("Periodo siguiente")).toHaveAttribute("aria-disabled", "true");
  await page.getByLabel("Periodo anterior").click();
  await expect(page).toHaveURL(/period=\d{4}-\d{2}-\d{2}/);
  await expect(page.getByText("PERIODO CERRADO")).toBeVisible();
  await expect(page.getByLabel("Periodo siguiente")).toHaveAttribute("href", /movimientos/);
});

test("el filtro Gastos oculta los ingresos y la búsqueda conserva el filtro", async ({ page }) => {
  await loginAsDemo(page);
  await page.goto(`/movimientos?type=mes&period=${PREV_MONTH}`);
  const rows = page.locator("main a[href^='/movimientos/']");
  await expect(rows.first()).toBeVisible();
  expect(await rows.filter({ hasText: "+$" }).count()).toBeGreaterThan(0);

  await page
    .getByRole("navigation", { name: "Filtro" })
    .getByRole("link", { name: "Gastos" })
    .click();
  await expect(page).toHaveURL(/filter=gastos/);
  await expect(rows.first()).toBeVisible();
  await expect(rows.filter({ hasText: "+$" })).toHaveCount(0);

  await page.getByLabel("Buscar movimientos").fill("zzzz-sin-resultados");
  await page.getByLabel("Buscar movimientos").press("Enter");
  await expect(page).toHaveURL(/filter=gastos/);
  await expect(page).toHaveURL(/q=zzzz/);
  await expect(page).toHaveURL(new RegExp(`period=${PREV_MONTH}`));
  await expect(page.getByText("Sin movimientos en este periodo.")).toBeVisible();
});

test("un period fuera de rango cae al periodo actual", async ({ page }) => {
  await loginAsDemo(page);
  await page.goto("/movimientos?type=quincena&period=2020-01-01");
  await expect(page.getByLabel("Periodo siguiente")).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByText("PERIODO CERRADO")).toHaveCount(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe sin violaciones serious/critical en /movimientos (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await loginAsDemo(page);
    await page.goto(`/movimientos?type=mes&period=${PREV_MONTH}`);
    await expect(page.locator("main a[href^='/movimientos/']").first()).toBeVisible();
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
