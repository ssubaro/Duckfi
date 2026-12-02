import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { loginAsDemo } from "./auth";

const DESTINATIONS = [
  { label: "INICIO", path: "/" },
  { label: "MOVS", path: "/movimientos" },
  { label: "HÁBITOS", path: "/habitos" },
  { label: "METAS", path: "/metas" },
];

test("Inicio carga con su encabezado y el tablero", async ({ page }) => {
  await loginAsDemo(page);
  await expect(page.getByRole("heading", { level: 1, name: "DUCKFI" })).toBeVisible();
  await expect(page.getByText("Disponible hoy")).toBeVisible();
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe sin violaciones serious/critical (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await loginAsDemo(page);
    await expect(page.getByRole("heading", { level: 1, name: "DUCKFI" })).toBeVisible();
    await expect(page).toHaveTitle(/Duckfi/); // el título llega por streaming
    for (const { path } of DESTINATIONS) {
      if (path !== "/") await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      const blocking = results.violations.filter(
        (v) => v.impact === "serious" || v.impact === "critical",
      );
      expect(
        blocking.map((v) => ({
          path,
          id: v.id,
          impact: v.impact,
          nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })),
        })),
      ).toEqual([]);
    }
  });
}

test("GlassNav tiene 5 destinos de al menos 44 px y cada uno lleva a una página con h1", async ({
  page,
}) => {
  await loginAsDemo(page);
  const nav = page.getByRole("navigation", { name: /principal/i });
  const items = nav.getByRole("link");
  await expect(items).toHaveCount(5);
  for (const item of await items.all()) {
    const box = await item.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
  }
  await expect(nav.getByRole("link", { name: "Nuevo movimiento" })).toHaveAttribute(
    "href",
    "/nuevo",
  );
  for (const { label, path } of DESTINATIONS) {
    await page
      .getByRole("navigation", { name: /principal/i })
      .getByRole("link", { name: new RegExp(label, "i") })
      .click();
    await expect(page).toHaveURL(new RegExp(`${path === "/" ? "/$" : path}$`));
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText(/404|could not be found/i)).toHaveCount(0);
  }
});

test("el engrane de Ajustes enlaza a /ajustes en Inicio y Movimientos", async ({ page }) => {
  await loginAsDemo(page);
  const gear = page.getByRole("link", { name: "Ajustes" });
  await expect(gear).toHaveAttribute("href", "/ajustes");
  expect((await gear.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(44);
  await page.goto("/movimientos");
  await expect(page.getByRole("link", { name: "Ajustes" })).toHaveAttribute("href", "/ajustes");
});

test("la insignia de ambiente no se superpone con el engrane", async ({ page }) => {
  await loginAsDemo(page);
  const gear = await page.getByRole("link", { name: "Ajustes" }).boundingBox();
  const badge = await page.getByTitle(/^Ambiente /).boundingBox();
  expect(gear).not.toBeNull();
  expect(badge).not.toBeNull();
  const overlap =
    badge!.x < gear!.x + gear!.width &&
    badge!.x + badge!.width > gear!.x &&
    badge!.y < gear!.y + gear!.height &&
    badge!.y + badge!.height > gear!.y;
  expect(overlap).toBe(false);
});

// La barra de título de Window (32 px, ancho completo) queda fuera de la regla de 44 px: ver Window.tsx.
test("la barra de título de Window es de 32 px y es el botón de minimizar", async ({ page }) => {
  await loginAsDemo(page);
  await page.goto("/ajustes"); // ventanas sin asa (en Inicio la barra lleva el asa: ver inicio.spec)
  const bar = page.getByRole("button", { name: /minimizar/i }).first();
  // Se reintenta: en WebKit el streaming puede reemplazar el botón entre encontrarlo y medirlo.
  await expect.poll(async () => Math.round((await bar.boundingBox())?.height ?? 0)).toBe(32);
});

// En Ajustes (ventanas sin estado guardado): minimizar en Inicio guarda ui_prefs y el demo es de
// solo lectura (Ruling 1).
test("hidratación OK bajo la CSP: el botón minimizar alterna a restaurar", async ({ page }) => {
  const cspErrors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" && /content security policy/i.test(m.text())) cspErrors.push(m.text());
  });
  await loginAsDemo(page);
  await page.goto("/ajustes");
  await page.waitForLoadState("networkidle");
  const button = page.getByRole("button", { name: /minimizar/i }).first();
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await button.click();
  // El label cambia a "Restaurar …" solo si React hidrató y procesó el click.
  await expect(page.getByRole("button", { name: /restaurar/i }).first()).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  expect(cspErrors).toEqual([]);
});

test("hidratación bajo la CSP: minimizar una ventana oculta su contenido", async ({ page }) => {
  const cspErrors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" && /content security policy/i.test(m.text())) cspErrors.push(m.text());
  });
  await loginAsDemo(page);
  await page.goto("/ajustes");
  await page.waitForLoadState("networkidle");
  const bar = page.getByRole("button", { name: /^minimizar /i }).first();
  await expect(bar).toHaveAttribute("aria-expanded", "true");
  const bodyId = await bar.getAttribute("aria-controls");
  const body = page.locator(`[id="${bodyId}"]`);
  await expect(body).toBeVisible();
  await bar.click();
  await expect(page.getByRole("button", { name: /^restaurar /i }).first()).toHaveAttribute(
    "aria-expanded",
    "false",
  );
  await expect(body).toHaveCount(0);
  expect(cspErrors).toEqual([]);
});

// iOS Safari hace zoom al enfocar un campo con fuente < 16 px.
test("todos los campos de texto miden al menos 16 px de fuente", async ({ page }) => {
  const smallInputs = async (where: string) =>
    page.locator("input:not([type=hidden]), textarea, select").evaluateAll(
      (els, w) =>
        els
          .filter((el) => (el as HTMLElement).offsetParent !== null)
          .map((el) => ({
            where: w,
            name: el.getAttribute("aria-label") ?? el.getAttribute("name") ?? el.id,
            size: parseFloat(getComputedStyle(el).fontSize),
          }))
          .filter((i) => i.size < 16),
      where,
    );

  await page.goto("/login");
  await expect(page.getByLabel("Correo")).toBeVisible();
  const found = await smallInputs("/login");

  await loginAsDemo(page);
  for (const { path, open } of [
    { path: "/nuevo", open: null },
    { path: "/movimientos", open: null },
    { path: "/ajustes/rubros", open: "+ RUBRO" },
    { path: "/ajustes/cuentas", open: "+ CUENTA" },
  ]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    if (open) {
      await page.getByRole("button", { name: open }).click();
      await expect(page.getByLabel("Nombre")).toBeVisible();
    }
    if (path === "/nuevo") {
      await page.getByRole("button", { name: /▾/ }).click();
      await expect(page.getByLabel("Fecha y hora")).toBeVisible();
    }
    found.push(...(await smallInputs(path)));
  }
  expect(found).toEqual([]);
});
