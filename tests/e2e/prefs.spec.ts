import { loadEnvConfig } from "@next/env";
import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { loginAsDemo, loginAsPrefs, PREFS_EMAIL, PREFS_PASSWORD } from "./auth";

// Mutan el tema del perfil prefs (Ruling 1): en serie, solo chromium, y se restaura `auto`.
test.describe.configure({ mode: "serial" });
test.skip(({ browserName }) => browserName !== "chromium", "muta el perfil: solo chromium");
test.use({ colorScheme: "light" });

const AMOUNT = /\$\d/;
// Monto con formato en el HTML/payload RSC: con signo, con miles o con centavos. No usa /\$\d/
// sobre el documento entero porque el payload RSC tiene referencias como "$1".
const FORMATTED_AMOUNT = /[−+]\$\d|\$\d{1,3}(?:,\d{3})+|\$\d+\.\d\d/;

test.afterAll(async () => {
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
  if (error || !data.user) throw new Error(`No se pudo restaurar el tema: ${error?.message}`);
  const { error: updateError } = await supabase
    .from("profiles")
    .update({ theme: "auto" })
    .eq("user_id", data.user.id);
  if (updateError) throw new Error(`No se pudo restaurar el tema: ${updateError.message}`);
});

// El ojo solo cambia una cookie de la sesión (no el perfil): puede usar el demo, que tiene datos.
test("el ojo oculta los montos de Movimientos durante la sesión", async ({ page, browser }) => {
  await loginAsDemo(page);
  await page.goto("/movimientos");
  const main = page.getByRole("main");
  await expect(main).toContainText(AMOUNT);
  const shown = (await main.locator("dd").allInnerTexts()).filter((t) => AMOUNT.test(t));
  expect(shown.length).toBeGreaterThan(0);
  // Control positivo: con el modo privado apagado el HTML del servidor sí trae montos con
  // formato (si esta regex dejara de coincidir, la aserción negativa de abajo no probaría nada).
  const visibleHtml = await (await page.request.get("/movimientos")).text();
  expect(visibleHtml).toMatch(FORMATTED_AMOUNT);

  await page.getByRole("button", { name: "Ocultar montos" }).click();
  const eye = page.getByRole("button", { name: "Mostrar montos" });
  await expect(eye).toHaveAttribute("aria-pressed", "false");
  await expect(main).not.toContainText(AMOUNT);
  await expect(main).toContainText("$■■■■");

  // Los montos ocultos no viajan en el HTML ni en el payload RSC.
  const html = await (await page.request.get("/movimientos")).text();
  for (const amount of shown) expect(html).not.toContain(amount);
  expect(html).not.toMatch(FORMATTED_AMOUNT);

  // Sigue oculto al navegar y volver.
  await page.goto("/");
  await page.goto("/movimientos");
  await expect(page.getByRole("button", { name: "Mostrar montos" })).toBeVisible();
  await expect(main).not.toContainText(AMOUNT);

  // Otra sesión (demo, private_on_open = false) los ve.
  const context = await browser.newContext();
  const other = await context.newPage();
  await loginAsDemo(other);
  await other.goto("/movimientos");
  await expect(other.getByRole("button", { name: "Ocultar montos" })).toBeVisible();
  await expect(other.getByRole("main")).toContainText(AMOUNT);
  await context.close();
});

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
