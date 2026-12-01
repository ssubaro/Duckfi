import AxeBuilder from "@axe-core/playwright";
import { loadEnvConfig } from "@next/env";
import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loginAsDemo, loginAsPrefs, PREFS_EMAIL, PREFS_PASSWORD } from "./auth";

const AMOUNT = /\$\d/;
// Monto con formato en el HTML/payload RSC (ver prefs.spec.ts): con signo, miles o centavos.
const FORMATTED_AMOUNT = /[−+]\$\d|\$\d{1,3}(?:,\d{3})+|\$\d+\.\d\d/;

async function openInicio(page: Page, path = "/"): Promise<void> {
  if (path !== "/" || !page.url().endsWith("/")) await page.goto(path);
  await expect(page.getByRole("heading", { level: 1, name: "DUCKFI" })).toBeVisible();
  await expect(page.getByRole("region", { name: "resumen.dat" })).toBeVisible();
}

// ---------------------------------------------------------------------------
// Solo lectura: demo (tiene movimientos y presupuesto de $6,000).
// ---------------------------------------------------------------------------

test("muestra Disponible hoy, resumen.dat y graficas.exe", async ({ page }) => {
  await loginAsDemo(page);
  await openInicio(page);
  const main = page.getByRole("main");
  await expect(main.getByText("Disponible hoy")).toBeVisible();
  await expect(main.getByText(/\d+ días? restantes?/)).toBeVisible();
  await expect(main.getByRole("region", { name: "graficas.exe" })).toBeVisible();
  const summary = main.getByRole("region", { name: "resumen.dat" });
  for (const label of ["Ingresos", "Gastos", "Tasa de ahorro", "Neto"]) {
    await expect(summary.getByText(label, { exact: true })).toBeVisible();
  }
  // Encabezado: Ajustes, ojo y tema, en ese orden.
  const header = page.locator("header").first();
  const names = await header
    .locator("a, button")
    .evaluateAll((els) => els.map((el) => el.getAttribute("aria-label")));
  expect(names).toEqual(["Ajustes", "Ocultar montos", expect.stringMatching(/^Cambiar a modo/)]);
});

test("Periodo anterior muestra el periodo cerrado y VOLVER A HOY regresa", async ({ page }) => {
  await loginAsDemo(page);
  await openInicio(page);
  await page.getByRole("link", { name: "Periodo anterior" }).click();
  await expect(page).toHaveURL(/period=\d{4}-\d{2}-\d{2}/);
  await expect(page.getByText("PERIODO CERRADO · SOLO LECTURA")).toBeVisible();
  await expect(page.getByText("Resultado del periodo")).toBeVisible();
  await expect(page.getByText(/^Cerrado · (quincena|mes) 1 atrás$/)).toBeVisible();
  await expect(page.getByText("Disponible hoy")).toHaveCount(0);

  await page.getByRole("link", { name: "VOLVER A HOY" }).click();
  await expect(page.getByText("PERIODO CERRADO · SOLO LECTURA")).toHaveCount(0);
  await expect(page.getByText("Disponible hoy")).toBeVisible();
  await expect(page).not.toHaveURL(/period=/);
});

test("MES cambia la URL a type=mes", async ({ page }) => {
  await loginAsDemo(page);
  await openInicio(page);
  await page
    .getByRole("navigation", { name: "Periodo" })
    .getByRole("link", { name: /^mes$/i })
    .click();
  await expect(page).toHaveURL(/type=mes/);
  await expect(
    page.getByRole("navigation", { name: "Periodo" }).locator('[aria-current="true"]'),
  ).toHaveText(/mes/i);
  await expect(page.getByText("Libre este mes")).toBeVisible();
});

test("un period fuera de rango cae al periodo actual", async ({ page }) => {
  await loginAsDemo(page);
  await openInicio(page, "/?type=quincena&period=2020-01-01");
  await expect(page.getByLabel("Periodo siguiente")).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByText("Disponible hoy")).toBeVisible();
});

// El ojo solo cambia una cookie de la sesión (no el perfil): puede usar el demo.
test("el ojo oculta los montos de Inicio y deja los porcentajes", async ({ page }) => {
  await loginAsDemo(page);
  await openInicio(page);
  const main = page.getByRole("main");
  await expect(main).toContainText(AMOUNT);
  // Control positivo: sin modo privado el HTML del servidor trae montos con formato.
  expect(await (await page.request.get("/")).text()).toMatch(FORMATTED_AMOUNT);

  await page.getByRole("button", { name: "Ocultar montos" }).click();
  await expect(page.getByRole("button", { name: "Mostrar montos" })).toBeVisible();
  await expect(main).not.toContainText(AMOUNT);
  await expect(main).toContainText("$■■■■");
  await expect(main).toContainText(/\d+%/);

  // Los montos ocultos no viajan en el HTML ni en el payload RSC.
  const html = await (await page.request.get("/")).text();
  expect(html).not.toMatch(FORMATTED_AMOUNT);
  await page.goto("/?type=mes");
  await expect(main).not.toContainText(AMOUNT);
});

test("el pato de fondo no provoca scroll horizontal", async ({ page }) => {
  await loginAsDemo(page);
  await openInicio(page);
  const duck = page.locator('[data-testid="inicio-duck"]');
  await expect(duck).toHaveAttribute("aria-hidden", "true");
  await expect(duck).toHaveCSS("pointer-events", "none");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test("los controles de Inicio miden al menos 44 px (barra y asa 32, flechas 36)", async ({
  page,
}) => {
  await loginAsDemo(page);
  await openInicio(page);
  await page.waitForLoadState("networkidle");
  const controls = [
    ...(await page.getByRole("main").getByRole("button").all()),
    ...(await page.getByRole("main").getByRole("link").all()),
    ...(await page.getByRole("main").getByRole("tab").all()),
  ];
  expect(controls.length).toBeGreaterThan(5);
  for (const el of controls) {
    const name = (await el.getAttribute("aria-label")) ?? (await el.innerText());
    const box = await el.boundingBox();
    if (!box) continue;
    let min = 43.5;
    if (/^(Minimizar|Restaurar|Mover) /.test(name))
      min = 29.5; // barra 32 / asa 32×30
    else if (/^Periodo (anterior|siguiente)$/.test(name)) min = 35.5;
    else if (/^(quincena|mes)$/i.test(name)) min = 31.5; // opción de la píldora de 44 px
    expect(box.height, name).toBeGreaterThanOrEqual(min);
  }
  // La barra con asa mide 32 px en total (Ruling 5), igual que la barra sin asa.
  for (const title of ["graficas.exe", "resumen.dat"]) {
    const bar = page.getByRole("button", { name: `Mover ${title}` }).locator("..");
    expect(Math.round((await bar.boundingBox())?.height ?? 0), title).toBe(32);
  }
});

for (const colorScheme of ["light", "dark"] as const) {
  for (const closed of [false, true]) {
    test(`axe sin violaciones serious/critical en Inicio (${colorScheme}${closed ? ", cerrado" : ""})`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme });
      await loginAsDemo(page);
      await openInicio(page);
      if (closed) {
        await page.getByRole("link", { name: "Periodo anterior" }).click();
        await expect(page.getByText("PERIODO CERRADO · SOLO LECTURA")).toBeVisible();
      }
      for (const tab of ["RUBROS", "TENDENCIA", "AHORRO"]) {
        await page.getByRole("tab", { name: tab }).click();
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze();
        const blocking = results.violations.filter(
          (v) => v.impact === "serious" || v.impact === "critical",
        );
        expect(
          blocking.map((v) => ({
            tab,
            id: v.id,
            nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })),
          })),
        ).toEqual([]);
      }
    });
  }
}

// ---------------------------------------------------------------------------
// Mutan ui_prefs o el perfil: usuario prefs (Ruling 1), en serie, solo chromium, y restauran.
// ---------------------------------------------------------------------------

test.describe("con el usuario prefs", () => {
  test.describe.configure({ mode: "serial" });
  test.skip(({ browserName }) => browserName !== "chromium", "muta ui_prefs: solo chromium");

  async function prefsClient() {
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

  async function resetPrefs() {
    const { supabase, userId } = await prefsClient();
    const del = await supabase.from("ui_prefs").delete().eq("user_id", userId);
    if (del.error) throw new Error(`No se pudo restaurar ui_prefs: ${del.error.message}`);
    const upd = await supabase
      .from("profiles")
      .update({ period_budget_cents: 600000 })
      .eq("user_id", userId);
    if (upd.error) throw new Error(`No se pudo restaurar el presupuesto: ${upd.error.message}`);
  }

  test.beforeAll(resetPrefs);
  test.afterAll(resetPrefs);

  /** Espera la Server Action saveLayout (POST a /) que dispara `action`. */
  async function savedAfter(page: Page, action: () => Promise<void>): Promise<void> {
    const saved = page.waitForResponse(
      (r) => r.request().method() === "POST" && new URL(r.url()).pathname === "/",
    );
    await action();
    expect((await saved).ok()).toBe(true);
  }

  const windowOrder = (page: Page) =>
    page
      .locator("[data-window-id]")
      .evaluateAll((els) => els.map((el) => el.getAttribute("data-window-id")));

  test("minimizar resumen.dat sobrevive a recargar", async ({ page }) => {
    await loginAsPrefs(page);
    await openInicio(page);
    await page.waitForLoadState("networkidle");
    await savedAfter(page, () =>
      page.getByRole("button", { name: "Minimizar resumen.dat" }).click(),
    );
    await page.reload();
    await expect(page.getByRole("button", { name: "Restaurar resumen.dat" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    await expect(page.getByText("Tasa de ahorro")).toHaveCount(0);

    await page.waitForLoadState("networkidle");
    await savedAfter(page, () =>
      page.getByRole("button", { name: "Restaurar resumen.dat" }).click(),
    );
    await expect(page.getByText("Tasa de ahorro")).toBeVisible();
  });

  test("con el teclado resumen.dat pasa al primer lugar y sigue ahí tras recargar", async ({
    page,
  }) => {
    await loginAsPrefs(page);
    await openInicio(page);
    await page.waitForLoadState("networkidle");
    expect(await windowOrder(page)).toEqual(["graficas", "resumen"]);

    const handle = page.getByRole("button", { name: "Mover resumen.dat" });
    await handle.focus();
    await savedAfter(page, async () => {
      await page.keyboard.press("Space");
      // El KeyboardSensor de dnd-kit engancha sus teclas en un setTimeout: esperar a que el arrastre
      // esté activo. El anuncio "Tomaste resumen.dat…" lo reemplaza de inmediato el de onDragOver
      // ("resumen.dat está sobre la posición 2 de 2."), así que se espera cualquiera de los dos.
      await expect(handle).toHaveAttribute("aria-pressed", "true");
      await expect(
        page.getByRole("status").filter({ hasText: /^(Tomaste )?resumen\.dat/ }),
      ).toBeAttached();
      await page.keyboard.press("ArrowUp");
      // dnd-kit calcula el nuevo destino en un efecto: soltar antes lo dejaría en su lugar.
      await expect(
        page.getByRole("status").filter({ hasText: "resumen.dat está sobre la posición 1 de 2." }),
      ).toBeAttached();
      await page.keyboard.press("Space");
    });
    expect(await windowOrder(page)).toEqual(["resumen", "graficas"]);

    await page.reload();
    await expect(page.getByRole("region", { name: "resumen.dat" })).toBeVisible();
    expect(await windowOrder(page)).toEqual(["resumen", "graficas"]);
  });

  test("sin presupuesto aparece el enlace Define tu presupuesto", async ({ page }) => {
    const { supabase, userId } = await prefsClient();
    try {
      const upd = await supabase
        .from("profiles")
        .update({ period_budget_cents: null })
        .eq("user_id", userId);
      if (upd.error) throw new Error(upd.error.message);
      await loginAsPrefs(page);
      await openInicio(page);
      const link = page.getByRole("link", { name: "Define tu presupuesto" });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute("href", "/ajustes#presupuesto");
    } finally {
      // Se restaura de inmediato: ajustes.spec.ts también usa el presupuesto del usuario prefs.
      await supabase.from("profiles").update({ period_budget_cents: 600000 }).eq("user_id", userId);
    }
  });
});
