import { expect, test } from "@playwright/test";
import { FORMATTED_AMOUNT, loginAsDemo } from "./auth";

// Solo usa el demo y una cookie: no muta el perfil (ver la regla en auth.ts). Solo chromium, como antes.
test.skip(({ browserName }) => browserName !== "chromium", "solo chromium");
test.use({ colorScheme: "light" });

const AMOUNT = /\$\d/;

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
