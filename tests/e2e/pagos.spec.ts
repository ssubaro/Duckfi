import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { FORMATTED_AMOUNT, loginAsPagos } from "./auth";

// Usuario pagos@duckfi.test (seed e2e, bloque "pagos"). Presupuesto de la quincena $10,000.
//   Netflix $199 manual, pending hoy · Spotify $115 automático en 3 días · Tele Liverpool MSI
//   $12,000 / 12 meses, 3 hechos, cuota $1,000 pending vencida hace 2 días · Sueldo automático
//   $10,000 ya anotado hoy (AUTO).
// Este archivo MUTA al usuario (paga Netflix, salta la cuota): en serie, solo chromium. Para
// repetirlo hay que re-sembrar el bloque "pagos" de supabase/seeds/e2e.sql (db reset o a mano).
// Las pruebas de solo lectura van primero; las que mutan, después.

test.describe.configure({ mode: "serial" });
test.skip(({ browserName }) => browserName !== "chromium", "muta al usuario: solo chromium");

async function openInicio(page: Page): Promise<void> {
  await loginAsPagos(page);
  await expect(page.getByRole("heading", { level: 1, name: "DUCKFI" })).toBeVisible();
  await expect(porPagar(page)).toBeVisible();
}

function porPagar(page: Page) {
  return page.getByRole("region", { name: "por_pagar.dat" });
}

function row(page: Page, name: string) {
  return porPagar(page).getByRole("listitem").filter({ hasText: name });
}

function available(page: Page) {
  return page.getByText("Disponible hoy", { exact: true }).locator("xpath=following-sibling::p[1]");
}

test("/ajustes/pagos: grupos, Pago 4 de 12 y aviso MSI", async ({ page }) => {
  await loginAsPagos(page);
  await page.goto("/ajustes/pagos");
  await expect(page.getByRole("heading", { level: 1, name: "Pagos programados" })).toBeVisible();
  const subs = page.getByRole("region", { name: "Suscripciones" });
  await expect(subs).toContainText("Netflix");
  await expect(subs).toContainText("Spotify");
  await expect(subs).toContainText("automático");
  const income = page.getByRole("region", { name: "Ingresos" });
  await expect(income).toContainText("Sueldo");
  await expect(income).toContainText("Días 15 y 31");
  const msi = page.getByRole("region", { name: "Meses sin intereses" });
  await expect(msi).toContainText("Tele Liverpool");
  await expect(msi).toContainText("Pago 4 de 12");
  await expect(msi).toContainText(
    "Ojo: tu banco puede mostrar menos saldo disponible en la tarjeta. Aparta el total de la compra aunque aquí solo cuente el pago de cada mes.",
  );
  // El sueldo ya tiene un cobro anotado: no se puede borrar, solo cancelar.
  const sueldo = income.getByRole("listitem").filter({ hasText: "Sueldo" });
  await expect(sueldo.getByRole("button", { name: "Cancelar pago Sueldo" })).toBeVisible();
  await expect(sueldo.getByRole("button", { name: "Borrar Sueldo" })).toHaveCount(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe sin violaciones serious/critical en Inicio con por_pagar.dat (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await openInicio(page);
    await expect(row(page, "Netflix")).toBeVisible();
    await expectNoBlocking(page);
  });

  test(`axe sin violaciones serious/critical en /ajustes/pagos (${colorScheme})`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await loginAsPagos(page);
    await page.goto("/ajustes/pagos");
    await expect(page.getByRole("region", { name: "Meses sin intereses" })).toBeVisible();
    await expectNoBlocking(page);
  });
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

test("modo privado: el monto de Netflix no está en el HTML", async ({ page }) => {
  await openInicio(page);
  // Control positivo: sin modo privado la fila muestra el monto.
  await expect(row(page, "Netflix")).toContainText("$199");

  await page.getByRole("button", { name: "Ocultar montos" }).click();
  await expect(page.getByRole("button", { name: "Mostrar montos" })).toBeVisible();
  await expect(row(page, "Netflix")).toContainText("$■■■■");
  await expect(row(page, "Netflix")).not.toContainText("$199");
  const html = await (await page.request.get("/")).text();
  expect(html).not.toMatch(FORMATTED_AMOUNT);
  expect(html).not.toContain("$199");
  expect(html).toContain("$■■■■");
});

test("Inicio: Por pagar lista lo pendiente y Ya lo pagué no mueve Disponible hoy", async ({
  page,
}) => {
  await openInicio(page);
  await expect(row(page, "Netflix")).toContainText("Hoy");
  await expect(row(page, "Tele Liverpool")).toContainText("Vencido");
  // Spotify es automático: se ve con AUTO, sin botones; el sueldo automático ya anotado no sale.
  await expect(row(page, "Spotify")).toContainText("AUTO");
  await expect(row(page, "Spotify").getByRole("button")).toHaveCount(0);
  await expect(row(page, "Sueldo")).toHaveCount(0);

  await expect(available(page)).toHaveText(/\$/);
  const before = await available(page).innerText();

  await row(page, "Netflix").getByRole("button", { name: "YA LO PAGUÉ" }).click();
  await row(page, "Netflix").getByRole("button", { name: "CONFIRMAR" }).click();
  await expect(row(page, "Netflix")).toHaveCount(0);
  // Lo pendiente pasó a gastado: no se cuenta dos veces.
  await expect(available(page)).toHaveText(before);
});

test("No este mes saca la cuota de Por pagar", async ({ page }) => {
  await openInicio(page);
  await expect(row(page, "Tele Liverpool")).toBeVisible();
  await row(page, "Tele Liverpool").getByRole("button", { name: "NO ESTE MES" }).click();
  await expect(row(page, "Tele Liverpool")).toHaveCount(0);
  await page.reload();
  await expect(porPagar(page)).toBeVisible();
  await expect(row(page, "Tele Liverpool")).toHaveCount(0);
});

test("Movimientos: lo anotado solo lleva AUTO y lo pagado a mano no", async ({ page }) => {
  await loginAsPagos(page);
  await page.goto("/movimientos");
  await expect(page.getByRole("heading", { level: 1, name: "Movimientos" })).toBeVisible();
  const sueldo = page.getByRole("link").filter({ hasText: "Sueldo" });
  await expect(sueldo).toHaveCount(1);
  await expect(sueldo).toContainText("AUTO");
  const netflix = page.getByRole("link").filter({ hasText: "Netflix" });
  await expect(netflix).toHaveCount(1);
  await expect(netflix).toContainText("−$199");
  await expect(netflix).not.toContainText("AUTO");
});

test("/ajustes/pagos: alta, pausa, reanudar, cancelar y borrar solo sin cobros", async ({
  page,
}) => {
  const name = `E2E-${randomUUID()}`;
  await loginAsPagos(page);
  await page.goto("/ajustes/pagos");
  await expect(page.getByRole("region", { name: "Suscripciones" })).toBeVisible();
  await page.waitForLoadState("networkidle"); // hidratado: los controles ya responden

  const item = () => page.getByRole("listitem").filter({ hasText: name });
  try {
    await page.getByRole("button", { name: "+ PAGO" }).click();
    await page.getByLabel("Nombre").fill(name);
    await page.getByLabel("Monto").fill("49");
    await page.getByLabel("Cuenta").selectOption({ label: "Efectivo" });
    await page.getByLabel("Rubro").selectOption({ label: "Suscripciones" });
    await page.getByRole("button", { name: "Guardar pago" }).click();
    await expect(item()).toBeVisible();
    await expect(item()).toContainText("$49");

    await page.getByRole("button", { name: `Pausar ${name}` }).click();
    await expect(item()).toContainText("En pausa");
    await page.getByRole("button", { name: `Reanudar ${name}` }).click();
    await expect(item()).not.toContainText("En pausa");

    // Sin cobros anotados se puede borrar; con ellos (Netflix, ya pagado) solo cancelar.
    await expect(page.getByRole("button", { name: `Borrar ${name}` })).toBeVisible();
    await expect(page.getByRole("button", { name: "Borrar Netflix" })).toHaveCount(0);

    await page.getByRole("button", { name: `Cancelar pago ${name}` }).click();
    await expect(
      page.getByText("Cancelar este pago no borra lo ya anotado. ¿Cancelarlo?"),
    ).toBeVisible();
    await page.getByRole("button", { name: "Sí, cancelar" }).click();
    await expect(item()).toHaveCount(0);
  } finally {
    // Limpieza: si falló antes de cancelar, se cancela o borra para no dejar el pago en la lista.
    await page.goto("/ajustes/pagos");
    if ((await item().count()) > 0) {
      await page.getByRole("button", { name: `Borrar ${name}` }).click();
      await page.getByRole("button", { name: "Sí, borrar" }).click();
      await expect(item()).toHaveCount(0);
    }
  }
});
