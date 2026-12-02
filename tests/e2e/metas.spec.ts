import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { FORMATTED_AMOUNT, loginAsDemo } from "./auth";

// Presupuestos y metas se prueban con el demo (ver auth.ts). Las pruebas de solo lectura no
// afirman totales globales ("Te quedan", total de metas): cambian mientras corren las demás.
// Las que mutan usan rubros y metas con nombre único, limpian en finally y corren en serie y
// solo en chromium.

const BUDGET_ERROR = "Escribe un monto mayor a $0 y hasta $1,000,000.";

function unique(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
}

/** Fecha local de CDMX (YYYY-MM-DD) desplazada `days` días / `years` años desde hoy. */
function cdmxDate(days = 0, years = 0): string {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format(
    new Date(),
  );
  const [y = 0, m = 1, d = 1] = today.split("-").map(Number);
  const date = new Date(Date.UTC(y + years, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

async function open(page: Page, path: string, heading: string | RegExp): Promise<void> {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
  await page.waitForLoadState("networkidle"); // hidratado: los botones ya responden
}

const openMetas = (page: Page, path = "/metas") => open(page, path, "Presupuestos y metas");

/** Clic y espera la respuesta completa del POST de la Server Action (ver habits.spec.ts). */
async function saveAfter(page: Page, click: () => Promise<void>): Promise<void> {
  const saved = page.waitForResponse(
    (r) => r.request().method() === "POST" && r.url().includes("/metas"),
  );
  await click();
  await (await saved).finished();
}

const budgetsWindow = (page: Page) => page.getByRole("region", { name: "presupuestos.txt" });
const goalsWindow = (page: Page) => page.getByRole("region", { name: "metas.exe" });
const goalBlock = (page: Page, name: string) =>
  goalsWindow(page).getByRole("article", { name, exact: true });

test.describe("solo lectura (demo)", () => {
  test("hero, presupuestos.txt ordenado con alertas y metas.exe del seed", async ({ page }) => {
    await loginAsDemo(page);
    await openMetas(page);
    await expect(page.getByText("Te quedan")).toBeVisible();
    await expect(budgetsWindow(page)).toBeVisible();
    await expect(goalBlock(page, "Fondo de emergencia")).toBeVisible();
    await expect(goalBlock(page, "Viaje a Oaxaca")).toBeVisible();

    const rows = await budgetsWindow(page).getByRole("listitem").allInnerTexts();
    expect(rows.length).toBeGreaterThan(0);
    const pcts = rows.map((text) => Number(/(\d+)%\s*$/.exec(text)?.[1] ?? NaN));
    expect(pcts.every((p) => Number.isFinite(p))).toBe(true);
    expect(pcts).toEqual([...pcts].sort((a, b) => b - a));
    rows.forEach((text, i) => {
      if ((pcts[i] ?? 0) >= 80) expect(text).toMatch(/Quedan|Excedido por/);
    });

    await expect(goalBlock(page, "Viaje a Oaxaca")).toContainText("después de");
    await expect(goalBlock(page, "Fondo de emergencia")).toContainText("a tiempo");
  });

  test("+$1,000 cambia el texto de Viaje a Oaxaca y aria-pressed", async ({ page }) => {
    await loginAsDemo(page);
    await openMetas(page);
    const viaje = goalBlock(page, "Viaje a Oaxaca");
    const before = await viaje.innerText();
    const extra = page.getByRole("button", { name: "+$1,000" });
    await expect(extra).toHaveAttribute("aria-pressed", "false");
    await extra.click();
    await expect(extra).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: "+$0" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expect(viaje).toContainText("Con +$1,000 extra por quincena.");
    expect(await viaje.innerText()).not.toBe(before);
  });

  test("MES cambia la URL a type=mes", async ({ page }) => {
    await loginAsDemo(page);
    await openMetas(page);
    await page
      .getByRole("navigation", { name: "Periodo" })
      .getByRole("link", { name: /^mes$/i })
      .click();
    await expect(page).toHaveURL(/type=mes/);
    await expect(
      page.getByRole("navigation", { name: "Periodo" }).locator('[aria-current="true"]'),
    ).toHaveText(/mes/i);
    await expect(budgetsWindow(page)).toBeVisible();
  });

  test("/metas/archivadas tiene su encabezado y vuelve a Metas", async ({ page }) => {
    await loginAsDemo(page);
    await open(page, "/metas/archivadas", "Metas archivadas");
    await expect(page.getByRole("link", { name: "Volver a Metas" })).toHaveAttribute(
      "href",
      "/metas",
    );
  });

  // notFound() dentro de Suspense llega con el shell ya enviado (status 200): se mira la página.
  test("una meta con id inválido o inexistente muestra la página 404", async ({ page }) => {
    await loginAsDemo(page);
    for (const id of ["no-es-uuid", "6f1b6c1e-0b0a-4f55-9a43-0d2f6f3a1a11"]) {
      await page.goto(`/metas/${id}`);
      await expect(page.getByText(/could not be found/i), id).toBeVisible();
    }
  });
});

// El ojo es una cookie Secure: WebKit la descarta en http://localhost (ver inicio.spec.ts).
test("con el ojo activo no hay montos en el hero, presupuestos.txt ni en las metas", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "cookie de privacidad: solo chromium");
  await loginAsDemo(page);
  await openMetas(page);
  const hero = page.getByTestId("metas-hero");
  // Control positivo: sin modo privado el hero trae montos.
  await expect(hero).toContainText(/\$\d/);

  await page.getByRole("button", { name: "Ocultar montos" }).click();
  await expect(page.getByRole("button", { name: "Mostrar montos" })).toBeVisible();

  for (const path of ["/metas", "/metas?type=mes"]) {
    await openMetas(page, path);
    expect(await hero.innerText(), path).not.toMatch(FORMATTED_AMOUNT);
    await expect(hero).toContainText("$■■■■");
    expect(await budgetsWindow(page).innerText(), path).not.toMatch(FORMATTED_AMOUNT);
    for (const name of ["Fondo de emergencia", "Viaje a Oaxaca"]) {
      expect(await goalBlock(page, name).innerText(), `${path} ${name}`).not.toMatch(
        FORMATTED_AMOUNT,
      );
    }
    await expect(goalsWindow(page)).toContainText("$■■■■"); // total de metas en la barra
    // El límite de Súper del seed ($4,000 por quincena) no viaja ni en el payload RSC.
    expect(await page.content(), path).not.toContain("$4,000");
  }

  // El editor tampoco recibe los límites: el campo de Súper llega vacío.
  await open(page, "/metas/presupuestos", "Presupuestos");
  const super_ = page.getByRole("listitem").filter({ hasText: "Súper" });
  await expect(super_.getByLabel("Quincena")).toHaveValue("");
  await expect(super_.getByLabel("Quincena")).toHaveAttribute(
    "placeholder",
    "Oculto en modo privado",
  );
  expect(await page.content()).not.toContain("$4,000");
});

test("con el ojo activo /metas/[id] no manda la meta ni los aportes (HTML del servidor incluido)", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "cookie de privacidad: solo chromium");
  await loginAsDemo(page);
  await openMetas(page);
  const href = await goalsWindow(page)
    .getByRole("link", { name: "Fondo de emergencia", exact: true })
    .getAttribute("href");
  expect(href).toMatch(/^\/metas\/[0-9a-f-]{36}$/);
  const goalPath = href ?? "";
  // Control positivo: sin modo privado el HTML trae montos.
  expect(await (await page.request.get(goalPath)).text()).toMatch(FORMATTED_AMOUNT);

  await page.getByRole("button", { name: "Ocultar montos" }).click();
  await expect(page.getByRole("button", { name: "Mostrar montos" })).toBeVisible();

  await open(page, goalPath, "Fondo de emergencia");
  const target = page.getByLabel("Meta", { exact: true });
  await expect(target).toHaveValue("");
  await expect(target).toHaveAttribute("placeholder", "Oculto en modo privado");
  const aportes = page.getByRole("region", { name: "aportes.dat" });
  await expect(aportes).toContainText("$■■■■");
  expect(await aportes.innerText()).not.toMatch(FORMATTED_AMOUNT);

  // HTML del servidor (incluye el payload RSC): ni monto formateado ni la meta en centavos
  // (3,000,000 en el seed) como número JSON.
  const html = await (await page.request.get(goalPath)).text();
  expect(html).not.toMatch(FORMATTED_AMOUNT);
  expect(html).not.toMatch(/(?<![\d.])3000000(?!\d)/);
});

test("los controles de /metas miden al menos 44 px (editar › 32, píldora de periodo 32)", async ({
  page,
}) => {
  await loginAsDemo(page);
  await openMetas(page);
  const main = page.getByRole("main");
  const controls = [
    ...(await main.getByRole("button").all()),
    ...(await main.getByRole("link").all()),
  ];
  expect(controls.length).toBeGreaterThan(5);
  for (const el of controls) {
    const name = (await el.getAttribute("aria-label")) ?? (await el.innerText());
    const box = await el.boundingBox();
    if (!box) continue;
    if (name === "Editar presupuestos") expect(Math.round(box.height), name).toBe(32);
    // Opción de la píldora Quincena/Mes (44 px en total), igual que en Inicio.
    else if (/^(quincena|mes)$/i.test(name)) expect(box.height, name).toBeGreaterThanOrEqual(31.5);
    else expect(box.height, name).toBeGreaterThanOrEqual(43.5);
  }
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe sin violaciones serious/critical en Metas (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await loginAsDemo(page);
    const blocking: unknown[] = [];
    for (const [path, heading] of [
      ["/metas", "Presupuestos y metas"],
      ["/metas/presupuestos", "Presupuestos"],
      ["/metas/nueva", "Nueva meta"],
    ] as const) {
      await open(page, path, heading);
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      for (const v of results.violations) {
        if (v.impact !== "serious" && v.impact !== "critical") continue;
        blocking.push({
          path,
          id: v.id,
          nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })),
        });
      }
    }
    expect(blocking).toEqual([]);
  });
}

test.describe("mutan el demo (en serie, solo chromium)", () => {
  test.describe.configure({ mode: "serial" });
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== "chromium", "muta estado compartido del demo");
  });

  test("presupuesto de un rubro nuevo: fijar, error y quitar", async ({ page }) => {
    await loginAsDemo(page);
    const rub = unique("Rub");
    const editorRow = () => page.getByRole("listitem").filter({ hasText: rub });
    const save = () =>
      saveAfter(page, () =>
        editorRow()
          .getByRole("button", { name: /^GUARDAR/ })
          .click(),
      );
    try {
      await open(page, "/ajustes/rubros", "Rubros");
      await page.getByRole("button", { name: "+ RUBRO" }).click();
      await page.getByLabel("Nombre").fill(rub);
      await page.getByRole("button", { name: "Crear rubro" }).click();
      await expect(
        page.getByRole("region", { name: "Gastos" }).getByText(rub, { exact: true }),
      ).toBeVisible();

      await open(page, "/metas/presupuestos", "Presupuestos");
      await editorRow().getByLabel("Quincena").fill("1,500");
      await save();
      await expect(editorRow().getByLabel("Mes")).toHaveAttribute(
        "placeholder",
        "Se calcula: $3,000",
      );

      await openMetas(page, "/metas?type=quincena");
      const row = budgetsWindow(page).getByRole("listitem").filter({ hasText: rub });
      await expect(row).toContainText("0%");

      await open(page, "/metas/presupuestos", "Presupuestos");
      await editorRow().getByLabel("Quincena").fill("0");
      await save();
      await expect(editorRow()).toContainText(BUDGET_ERROR);

      await editorRow().getByLabel("Quincena").fill("");
      await save();
      await expect(editorRow()).not.toContainText(BUDGET_ERROR);
      await openMetas(page, "/metas?type=quincena");
      await expect(budgetsWindow(page).getByRole("listitem").filter({ hasText: rub })).toHaveCount(
        0,
      );
    } finally {
      // Quitar el límite no debe impedir archivar: archivado, su presupuesto ya no cuenta.
      try {
        await open(page, "/metas/presupuestos", "Presupuestos");
        if ((await editorRow().count()) > 0) {
          for (const field of ["Quincena", "Mes"]) {
            const input = editorRow().getByLabel(field);
            if ((await input.inputValue()) === "") continue;
            await input.fill("");
            await saveAfter(page, () => input.blur());
          }
        }
      } catch (e) {
        console.warn(`No se pudo quitar el límite de ${rub}:`, e);
      }
      await open(page, "/ajustes/rubros", "Rubros");
      const archive = page.getByRole("button", { name: `Archivar ${rub}` });
      if ((await archive.count()) > 0) await archive.click();
      await expect(
        page.getByRole("region", { name: "Gastos" }).getByText(rub, { exact: true }),
      ).toHaveCount(0);
    }
  });

  test("meta: crear, aportar, fecha futura, archivar y borrar", async ({ page }) => {
    await loginAsDemo(page);
    const name = unique("Meta");
    let goalUrl: string | null = null;
    try {
      await open(page, "/metas/nueva", "Nueva meta");
      await page.getByLabel("Nombre").fill(name);
      await page.getByLabel("Meta", { exact: true }).fill("10,000");
      await page.getByLabel("Fecha meta").fill(cdmxDate(0, 1));
      await saveAfter(page, () => page.getByRole("button", { name: "GUARDAR" }).click());
      await expect(page).toHaveURL(/\/metas$/);
      await expect(goalBlock(page, name)).toContainText("Sin aportes recientes");
      await expect(goalBlock(page, name)).toContainText("0%");

      await goalBlock(page, name).getByRole("link", { name }).click();
      await expect(page).toHaveURL(/\/metas\/[0-9a-f-]{36}$/);
      goalUrl = new URL(page.url()).pathname;
      await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
      await page.waitForLoadState("networkidle");

      const contributions = page.getByRole("region", { name: "aportes.dat" });
      await expect(contributions.getByLabel("Fecha", { exact: true })).toHaveValue(cdmxDate());
      await contributions.getByLabel("Monto").fill("2,000");
      await saveAfter(page, () =>
        contributions.getByRole("button", { name: "Registrar aporte" }).click(),
      );
      await expect(contributions.getByRole("listitem")).toHaveCount(1);
      await expect(contributions.getByRole("listitem")).toContainText("$2,000");
      await expect(
        contributions.getByRole("button", { name: /^Borrar aporte del / }),
      ).toBeVisible();

      await contributions.getByLabel("Monto").fill("100");
      await contributions.getByLabel("Fecha", { exact: true }).fill(cdmxDate(1));
      await saveAfter(page, () =>
        contributions.getByRole("button", { name: "Registrar aporte" }).click(),
      );
      await expect(contributions).toContainText("La fecha no puede ser futura.");
      await expect(contributions.getByRole("listitem")).toHaveCount(1);

      await openMetas(page);
      await expect(goalBlock(page, name)).toContainText("20%");

      await open(page, goalUrl, name);
      await saveAfter(page, () => page.getByRole("button", { name: "Archivar meta" }).click());
      await expect(page.getByRole("button", { name: "Restaurar meta" })).toBeVisible();

      await openMetas(page);
      await expect(goalBlock(page, name)).toHaveCount(0);
      await page.getByRole("link", { name: /^Metas archivadas \(\d+\)$/ }).click();
      await expect(page.getByRole("heading", { level: 1, name: "Metas archivadas" })).toBeVisible();
      await expect(page.getByRole("link", { name })).toHaveAttribute("href", goalUrl);
    } finally {
      if (goalUrl === null) {
        // No se llegó a leer el id: se busca la meta por nombre en /metas.
        await openMetas(page);
        const link = goalsWindow(page).getByRole("link", { name, exact: true });
        if ((await link.count()) > 0) goalUrl = await link.getAttribute("href");
      }
      if (goalUrl !== null) {
        await open(page, goalUrl, name);
        await page.getByRole("button", { name: "Borrar meta" }).click();
        await expect(page.getByText("Se borran también sus aportes.")).toBeVisible();
        await saveAfter(page, () =>
          page.getByRole("button", { name: "Confirmar borrado" }).click(),
        );
        await expect(page).toHaveURL(/\/metas$/);
        await expect(goalBlock(page, name)).toHaveCount(0);
      }
    }
  });
});
