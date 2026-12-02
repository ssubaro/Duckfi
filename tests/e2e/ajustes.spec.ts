import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { loginAsPrefs, prefsClient } from "./auth";

// Mutan el perfil prefs (Ruling 1): en serie, solo chromium, y se restauran los valores.
test.describe.configure({ mode: "serial" });
test.skip(({ browserName }) => browserName !== "chromium", "muta el perfil: solo chromium");
test.use({ colorScheme: "light" });

const BUDGET_ERROR = "Escribe un monto mayor a $0 y hasta $1,000,000.";

test.afterAll(async () => {
  const { supabase, userId } = await prefsClient();
  const { error: updateError } = await supabase
    .from("profiles")
    .update({
      theme: "auto",
      default_period: "quincena",
      period_budget_cents: 600000,
      private_on_open: false,
    })
    .eq("user_id", userId);
  if (updateError) throw new Error(`No se pudo restaurar prefs: ${updateError.message}`);
});

/** Espera la respuesta de la Server Action que dispara `click` (POST a /ajustes). */
async function saveAfter(page: Page, click: () => Promise<void>): Promise<void> {
  const saved = page.waitForResponse(
    (r) => r.request().method() === "POST" && r.url().includes("/ajustes"),
  );
  await click();
  await saved;
}

async function openSettings(page: Page): Promise<void> {
  await page.goto("/ajustes");
  await expect(page.getByRole("heading", { level: 1, name: "Ajustes" })).toBeVisible();
  await page.waitForLoadState("networkidle"); // hidratado: los controles ya responden
}

test("las ventanas siguen el orden del plan", async ({ page }) => {
  await loginAsPrefs(page);
  await openSettings(page);
  const titles = [
    "cuenta.usr",
    "apariencia.cfg",
    "presupuesto.cfg",
    "rubros.txt",
    "cuentas.dat",
    "atajo_ios.lnk",
  ];
  const positions = await Promise.all(
    titles.map(async (t) => (await page.getByText(t, { exact: true }).boundingBox())?.y ?? -1),
  );
  expect(positions.every((y) => y >= 0)).toBe(true);
  expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  await expect(page.locator("#presupuesto")).toBeVisible();
});

test("OSCURO aplica el tema y sobrevive a recargar", async ({ page }) => {
  await loginAsPrefs(page);
  await openSettings(page);
  await saveAfter(page, () => page.getByRole("radio", { name: "OSCURO" }).click());
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect
    .poll(
      async () => (await page.context().cookies()).find((c) => c.name === "duckfi_theme")?.value,
    )
    .toBe("dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("radio", { name: "OSCURO" })).toHaveAttribute("aria-checked", "true");
  await page.waitForLoadState("networkidle");
  await saveAfter(page, () => page.getByRole("radio", { name: "AUTO" }).click());
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", /.*/);
});

test("MES como periodo por defecto abre Movimientos en mes", async ({ page }) => {
  await loginAsPrefs(page);
  await openSettings(page);
  await saveAfter(page, () => page.getByRole("radio", { name: "MES" }).click());
  await expect(page.getByRole("radio", { name: "MES" })).toHaveAttribute("aria-checked", "true");
  await expect
    .poll(async () => {
      await page.goto("/movimientos");
      return page.locator('nav[aria-label="Periodo"] [aria-current="true"]').first().innerText();
    })
    .toMatch(/mes/i);
  await openSettings(page);
  await saveAfter(page, () => page.getByRole("radio", { name: "QUINCENA" }).click());
  await expect(page.getByRole("radio", { name: "QUINCENA" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
});

test("presupuesto: guarda 7,500 y rechaza 0", async ({ page }) => {
  await loginAsPrefs(page);
  await openSettings(page);
  const field = page.getByLabel("Presupuesto por quincena");
  await expect(field).toHaveValue("6000");
  await field.fill("7,500");
  await saveAfter(page, () => page.getByRole("button", { name: "GUARDAR" }).click());
  await expect
    .poll(async () => {
      await page.reload();
      return page.getByLabel("Presupuesto por quincena").inputValue();
    })
    .toBe("7500");

  await page.waitForLoadState("networkidle");
  await page.getByLabel("Presupuesto por quincena").fill("0");
  await page.getByRole("button", { name: "GUARDAR" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toHaveText(BUDGET_ERROR);
});

// Aquí y no en inicio.spec.ts: este archivo (en serie) es el único que toca el presupuesto de prefs.
// prefs no tiene presupuestos por rubro: sin el del perfil no hay presupuesto y aparece el enlace.
test("Quitar el presupuesto deja en Inicio el enlace Define tu presupuesto", async ({ page }) => {
  await loginAsPrefs(page);
  await openSettings(page);
  await saveAfter(page, () =>
    page
      .getByRole("region", { name: "presupuesto.cfg" })
      .getByRole("button", { name: "Quitar" })
      .click(),
  );
  await expect(page.getByLabel("Presupuesto por quincena")).toHaveValue("");
  await page.goto("/");
  const link = page.getByRole("link", { name: "Define tu presupuesto" });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href", "/metas/presupuestos");
  await expect(page.getByText("Disponible hoy")).toBeVisible();
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe sin violaciones serious/critical en /ajustes (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await loginAsPrefs(page);
    await openSettings(page);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const blocking = results.violations.filter(
      (v) => v.impact === "serious" || v.impact === "critical",
    );
    expect(blocking.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) }))).toEqual([]);
  });
}

// Al final: dejan el tema en oscuro (afterAll lo restaura); los axe de arriba corren con `auto`.
test("el tema oscuro se guarda y se aplica antes de hidratar", async ({ page }) => {
  await loginAsPrefs(page);
  await page.goto("/movimientos");
  await page.waitForLoadState("networkidle"); // hidratado: el botón ya responde
  const html = page.locator("html");
  await expect(html).not.toHaveAttribute("data-theme", /.*/);

  const saved = page.waitForResponse(
    (r) => r.request().method() === "POST" && r.url().includes("/movimientos"),
  );
  await page.getByRole("button", { name: "Cambiar a modo oscuro" }).click();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("button", { name: "Cambiar a modo claro" })).toBeVisible();
  await saved;

  // El script del <head> viene en el HTML del servidor.
  const serverHtml = await (await page.request.get("/")).text();
  expect(serverHtml).toMatch(/<head>[\s\S]*<script id="duckfi-theme">[\s\S]*<\/head>/);

  // Tras recargar, el atributo ya está en domcontentloaded.
  await page.reload({ waitUntil: "domcontentloaded" });
  expect(await page.content()).toMatch(/<html[^>]*data-theme="dark"/);

  // Prueba fuerte: sin el JS de Next (sin hidratar) el script inline basta.
  await page.route("**/_next/static/**/*.js", (route) => route.abort());
  await page.goto("/");
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(page.locator('meta[name="theme-color"]')).toHaveCount(1);
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#0E1D57");
  await page.unroute("**/_next/static/**/*.js");

  // Ya hidratado sigue habiendo una sola meta (React no administra las de theme-color).
  await page.goto("/movimientos");
  await page.waitForLoadState("networkidle");
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(page.locator('meta[name="theme-color"]')).toHaveCount(1);
});

test("dispositivo nuevo: sin cookie el tema sale del perfil", async ({ page, context }) => {
  await loginAsPrefs(page);
  await context.clearCookies({ name: "duckfi_theme" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect
    .poll(async () => (await context.cookies()).find((c) => c.name === "duckfi_theme")?.value)
    .toBe("dark");
});
