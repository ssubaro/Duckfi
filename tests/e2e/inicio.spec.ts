import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { FORMATTED_AMOUNT, loginAsDemo, loginAsPrefs, prefsClient } from "./auth";

const AMOUNT = /\$\d/;

async function openInicio(page: Page, path = "/"): Promise<void> {
  if (path !== "/" || !page.url().endsWith("/")) await page.goto(path);
  await expect(page.getByRole("heading", { level: 1, name: "DUCKFI" })).toBeVisible();
  await expect(page.getByRole("region", { name: "resumen.dat" })).toBeVisible();
}

// ---------------------------------------------------------------------------
// Solo lectura: demo (tiene movimientos y presupuesto de $6,000).
// ---------------------------------------------------------------------------

test("muestra Disponible hoy, hábitos_hoy, resumen.dat, graficas.exe y presupuestos.txt", async ({
  page,
}) => {
  await loginAsDemo(page);
  await openInicio(page);
  const main = page.getByRole("main");
  await expect(main.getByText("Disponible hoy")).toBeVisible();
  await expect(main.getByText(/\d+ días? restantes?/)).toBeVisible();
  await expect(main.getByRole("region", { name: "graficas.exe" })).toBeVisible();
  // hábitos_hoy (F3): el título lleva el conteo del día; el checklist es el de /habitos.
  const habits = main.getByRole("region", { name: /^hábitos_hoy · \d+\/\d+$/ });
  await expect(habits.getByRole("checkbox", { name: /Cocinar en casa/ })).toBeVisible();
  const summary = main.getByRole("region", { name: "resumen.dat" });
  // F4: "Para metas" reemplaza a "Neto".
  for (const label of ["Ingresos", "Gastos", "Tasa de ahorro", "Para metas"]) {
    await expect(summary.getByText(label, { exact: true })).toBeVisible();
  }
  await expect(summary.getByText("Neto", { exact: true })).toHaveCount(0);
  await expect(summary.getByText(/^Libre est[ae] (quincena|mes)$/)).toBeVisible();
  await expect(main.getByRole("region", { name: "presupuestos.txt" })).toBeVisible();
  // Encabezado: Ajustes, ojo y tema, en ese orden.
  const header = page.locator("header").first();
  const names = await header
    .locator("a, button")
    .evaluateAll((els) => els.map((el) => el.getAttribute("aria-label")));
  expect(names).toEqual(["Ajustes", "Ocultar montos", expect.stringMatching(/^Cambiar a modo/)]);
});

/** aria-label de cada barra de presupuestos.txt: "Comida: 82% · cerca". */
async function budgetBars(page: Page): Promise<string[]> {
  const win = page.getByRole("main").getByRole("region", { name: "presupuestos.txt" });
  const bars = win.getByRole("img", { name: /: \d+%/ });
  await expect(bars.first()).toBeVisible();
  return bars.evaluateAll((els) => els.map((el) => el.getAttribute("aria-label") ?? ""));
}

const pctOf = (label: string) => Number(/: (\d+)%/.exec(label)?.[1]);

test("presupuestos.txt: barras por rubro con %, y texto de alerta desde 80%", async ({ page }) => {
  await loginAsDemo(page);
  await openInicio(page);
  const labels = await budgetBars(page);
  expect(labels.length).toBeGreaterThan(0);
  expect(labels.length).toBeLessThanOrEqual(5);
  for (const label of labels) {
    if (pctOf(label) >= 80) expect(label).toMatch(/: \d+% · (cerca|excedido)$/);
    else expect(label).toMatch(/: \d+%$/);
  }
  // De mayor a menor % de uso.
  const pcts = labels.map(pctOf);
  expect(pcts).toEqual([...pcts].sort((a, b) => b - a));
  const win = page.getByRole("main").getByRole("region", { name: "presupuestos.txt" });
  await expect(win.getByRole("img").first().locator("span")).toHaveCount(10);
});

test("presupuestos.txt sigue al periodo elegido, también si está cerrado", async ({ page }) => {
  await loginAsDemo(page);
  await openInicio(page);
  await page.getByRole("link", { name: "Periodo anterior" }).click();
  await expect(page.getByText("PERIODO CERRADO · SOLO LECTURA")).toBeVisible();
  expect((await budgetBars(page)).length).toBeGreaterThan(0);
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
test("el ojo oculta los montos de Inicio y deja los porcentajes", async ({ page, browserName }) => {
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
  // presupuestos.txt solo lleva porcentajes: siguen a la vista con el ojo activo.
  const budgets = main.getByRole("region", { name: "presupuestos.txt" });
  await expect(budgets).toContainText(/\d+%/);
  await expect(budgets).not.toContainText(AMOUNT);

  // En e2e la app corre con NODE_ENV=production sobre http://localhost: la cookie de privacidad
  // lleva Secure y WebKit la descarta en http (Chromium trata localhost como seguro). En el iPhone
  // la app va por HTTPS, así que esto solo afecta a la prueba: lo que sigue se verifica en Chromium.
  if (browserName === "webkit") return;

  // Los montos ocultos no viajan en el HTML ni en el payload RSC.
  const html = await (await page.request.get("/")).text();
  expect(html).not.toMatch(FORMATTED_AMOUNT);
  // Las gráficas (componente cliente) reciben los rubros sin centavos (maskChartAmounts). En el
  // payload RSC del HTML las comillas van escapadas: \"cents\":34000.
  expect(html).not.toMatch(/\\?"cents\\?":[1-9]/);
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
  for (const title of ["hábitos_hoy", "graficas.exe", "resumen.dat", "presupuestos.txt"]) {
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
// Mutan ui_prefs: usuario prefs (Ruling 1), en serie, solo chromium, y se borran al final.
// "Sin presupuesto" vive en ajustes.spec.ts: es el único archivo que toca el presupuesto de prefs.
// ---------------------------------------------------------------------------

test.describe("con el usuario prefs", () => {
  test.describe.configure({ mode: "serial" });
  test.skip(({ browserName }) => browserName !== "chromium", "muta ui_prefs: solo chromium");

  async function resetPrefs() {
    const { supabase, userId } = await prefsClient();
    const del = await supabase.from("ui_prefs").delete().eq("user_id", userId);
    if (del.error) throw new Error(`No se pudo restaurar ui_prefs: ${del.error.message}`);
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
    expect(await windowOrder(page)).toEqual(["habitos", "graficas", "resumen", "presupuestos"]);

    const handle = page.getByRole("button", { name: "Mover resumen.dat" });
    await handle.focus();
    await savedAfter(page, async () => {
      await page.keyboard.press("Space");
      // El KeyboardSensor de dnd-kit engancha sus teclas en un setTimeout: esperar a que el arrastre
      // esté activo. El anuncio "Tomaste resumen.dat…" lo reemplaza de inmediato el de onDragOver
      // ("resumen.dat está sobre la posición 3 de 4."), así que se espera cualquiera de los dos.
      await expect(handle).toHaveAttribute("aria-pressed", "true");
      await expect(
        page.getByRole("status").filter({ hasText: /^(Tomaste )?resumen\.dat/ }),
      ).toBeAttached();
      // dnd-kit calcula el nuevo destino en un efecto: cada flecha espera su anuncio.
      for (const position of [2, 1]) {
        await page.keyboard.press("ArrowUp");
        await expect(
          page
            .getByRole("status")
            .filter({ hasText: `resumen.dat está sobre la posición ${position} de 4.` }),
        ).toBeAttached();
      }
      await page.keyboard.press("Space");
    });
    expect(await windowOrder(page)).toEqual(["resumen", "habitos", "graficas", "presupuestos"]);

    await page.reload();
    await expect(page.getByRole("region", { name: "resumen.dat" })).toBeVisible();
    expect(await windowOrder(page)).toEqual(["resumen", "habitos", "graficas", "presupuestos"]);
  });

  test("una pulsación larga en cualquier parte de la barra arrastra; un toque minimiza", async ({
    page,
  }) => {
    await resetPrefs();
    // Las dos barras a la vista a la vez: el toque viaja por coordenadas de la ventana.
    await page.setViewportSize({ width: 402, height: 1800 });
    await loginAsPrefs(page);
    await openInicio(page);
    await page.waitForLoadState("networkidle");
    expect(await windowOrder(page)).toEqual(["habitos", "graficas", "resumen", "presupuestos"]);

    // La barra entera (asa + botón): su centro cae en el botón que minimiza, no en el ⠿.
    const barOf = (title: string) =>
      page.getByRole("button", { name: `Mover ${title}` }).locator("..");
    const centerOf = async (title: string) => {
      const box = await barOf(title).boundingBox();
      if (!box) throw new Error(`Sin caja para la barra de ${title}`);
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    };
    const from = await centerOf("resumen.dat");
    const to = await centerOf("hábitos_hoy");
    expect(from.y).toBeLessThan(1800);

    const cdp = await page.context().newCDPSession(page);
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", x: number, y: number) =>
      cdp.send("Input.dispatchTouchEvent", {
        type,
        touchPoints: type === "touchEnd" ? [] : [{ x, y }],
      });

    await savedAfter(page, async () => {
      await touch("touchStart", from.x, from.y);
      await page.waitForTimeout(400); // más que el delay de 250 ms del TouchSensor
      await expect(page.locator('[data-window-id="resumen"]')).toHaveCSS("opacity", "0.45");
      for (let step = 1; step <= 10; step++) {
        const t = step / 10;
        await touch("touchMove", from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t);
      }
      await touch("touchEnd", to.x, to.y);
    });
    expect((await windowOrder(page))[0]).toBe("resumen");
    // Soltar no minimizó la ventana arrastrada.
    await expect(page.getByRole("button", { name: "Minimizar resumen.dat" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    const order = await windowOrder(page);

    await page.reload();
    await expect(page.getByRole("region", { name: "resumen.dat" })).toBeVisible();
    expect(await windowOrder(page)).toEqual(order);

    // Un toque corto en la barra sigue minimizando.
    await page.waitForLoadState("networkidle");
    await savedAfter(page, () =>
      page.getByRole("button", { name: "Minimizar graficas.exe" }).tap(),
    );
    await expect(page.getByRole("button", { name: "Restaurar graficas.exe" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });
});
