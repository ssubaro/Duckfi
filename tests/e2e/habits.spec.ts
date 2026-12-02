import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { loginAsDemo } from "./auth";

// El usuario demo es compartido por las pruebas en paralelo (webkit + chromium): cada prueba
// crea hábitos con nombre único, los borra al final y nunca afirma el total N/M.

function unique(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
}

async function openEditor(page: Page): Promise<void> {
  await page.goto("/habitos/editar");
  await expect(page.getByRole("heading", { level: 1, name: "Editar hábitos" })).toBeVisible();
  await page.waitForLoadState("networkidle"); // hidratado: los botones ya responden
}

async function openHabits(page: Page): Promise<void> {
  await page.goto("/habitos");
  await expect(page.getByRole("heading", { level: 1, name: "Hábitos" })).toBeVisible();
  await page.waitForLoadState("networkidle");
}

/**
 * Hace clic y espera la respuesta del POST de la Server Action. Sin esto, WebKit puede recargar
 * o navegar antes de que el guardado llegue a la base (el estado optimista ya se ve en pantalla).
 */
async function saveAfter(page: Page, click: () => Promise<void>): Promise<void> {
  const saved = page.waitForResponse(
    (r) => r.request().method() === "POST" && r.url().includes("/habitos"),
  );
  await click();
  // El cuerpo (RSC revalidado) llega después de las cabeceras: si se navega antes, el fetch se
  // aborta y Next hace una navegación completa que interrumpe el siguiente page.goto.
  await (await saved).finished();
}

async function createHabit(page: Page, name: string, categories: string[] = []): Promise<void> {
  await openEditor(page);
  await page.getByRole("button", { name: "+ HÁBITO" }).click();
  await page.getByLabel("Nombre").fill(name);
  const group = page.getByRole("group", { name: "Rubros vinculados" });
  for (const c of categories) {
    const chip = group.getByRole("button", { name: c, exact: true });
    await chip.click();
    await expect(chip).toHaveAttribute("aria-pressed", "true");
  }
  await saveAfter(page, () => page.getByRole("button", { name: "GUARDAR" }).click());
  await expect(page.getByRole("region", { name: "habitos.cfg" }).getByText(name)).toBeVisible();
}

async function deleteHabit(page: Page, name: string): Promise<void> {
  await page.getByRole("button", { name: `Borrar ${name}` }).click();
  await expect(page.getByText("Se borran también sus registros.")).toBeVisible();
  await saveAfter(page, () => page.getByRole("button", { name: "Confirmar borrado" }).click());
  await expect(page.getByText(name)).toHaveCount(0);
}

/** Limpieza: borra los hábitos que sigan existiendo (no falla si la prueba no llegó a crearlos). */
async function cleanup(page: Page, names: string[]): Promise<void> {
  await openEditor(page);
  for (const name of names) {
    if ((await page.getByRole("button", { name: `Borrar ${name}` }).count()) > 0) {
      await deleteHabit(page, name);
    }
  }
}

test("marcar hábito: la casilla y la racha persisten tras recargar", async ({ page }) => {
  await loginAsDemo(page);
  const name = unique("Hab");
  try {
    await createHabit(page, name, ["Comida"]);

    await openHabits(page);
    const box = page.getByRole("checkbox", { name });
    await expect(box).toHaveAttribute("aria-checked", "false");
    await expect(box).toContainText("0d");
    await expect(box).toContainText("Comida");

    await saveAfter(page, () => box.click());
    await expect(box).toHaveAttribute("aria-checked", "true");
    await expect(box).toContainText("1d");

    await page.reload();
    await expect(box).toHaveAttribute("aria-checked", "true");
    await expect(box).toContainText("1d");
    await page.waitForLoadState("networkidle");

    await saveAfter(page, () => box.click());
    await expect(box).toHaveAttribute("aria-checked", "false");
    await expect(box).toContainText("0d");
  } finally {
    await cleanup(page, [name]);
  }
});

test("editar, archivar, restaurar y borrar un hábito", async ({ page }) => {
  await loginAsDemo(page);
  const name = unique("Hab");
  const renamed = unique("Ren");
  try {
    await createHabit(page, name);

    // Renombrar.
    await page.getByRole("button", { name: `Editar ${name}` }).click();
    await page.getByLabel("Nombre").fill(renamed);
    await saveAfter(page, () => page.getByRole("button", { name: "GUARDAR" }).click());
    const active = page.getByRole("region", { name: "habitos.cfg" });
    await expect(active.getByText(renamed)).toBeVisible();
    await openHabits(page);
    await expect(page.getByRole("checkbox", { name: renamed })).toBeVisible();
    await expect(page.getByRole("checkbox", { name })).toHaveCount(0);

    // Marcar hoy antes de archivar: los logs deben sobrevivir al archivado.
    const box = page.getByRole("checkbox", { name: renamed });
    await saveAfter(page, () => box.click());
    await expect(box).toContainText("1d");
    await page.reload();
    await expect(box).toHaveAttribute("aria-checked", "true");
    await page.waitForLoadState("networkidle");

    // Archivar: sale del checklist y aparece en archivados.cfg.
    await openEditor(page);
    await saveAfter(page, () => page.getByRole("button", { name: `Archivar ${renamed}` }).click());
    const archived = page.getByRole("region", { name: "archivados.cfg" });
    await expect(archived.getByText(renamed)).toBeVisible();
    await expect(active.getByText(renamed)).toHaveCount(0);
    await openHabits(page);
    await expect(page.getByRole("checkbox", { name: renamed })).toHaveCount(0);

    // Restaurar: vuelve.
    await openEditor(page);
    await saveAfter(page, () => page.getByRole("button", { name: `Restaurar ${renamed}` }).click());
    await expect(active.getByText(renamed)).toBeVisible();
    await openHabits(page);
    await expect(page.getByRole("checkbox", { name: renamed })).toBeVisible();
    await expect(page.getByRole("checkbox", { name: renamed })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(page.getByRole("checkbox", { name: renamed })).toContainText("1d");

    // Borrar: ya no está en ningún lado.
    await openEditor(page);
    await deleteHabit(page, renamed);
    await openHabits(page);
    await expect(page.getByText(renamed)).toHaveCount(0);
  } finally {
    await cleanup(page, [name, renamed]);
  }
});

test("seed: ventanas de HabitosRetro en orden; Meditar (inactivo) no aparece", async ({ page }) => {
  await loginAsDemo(page);
  await openHabits(page);
  await expect(
    page.getByText(/^(Lunes|Martes|Miércoles|Jueves|Viernes|Sábado|Domingo) \d+ de /),
  ).toBeVisible();
  const titles = await page
    .getByRole("main")
    .locator("section[aria-label]")
    .evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")));
  expect(titles).toHaveLength(4);
  expect(titles[0]).toMatch(/^hoy · \d+\/\d+$/);
  expect(titles.slice(1)).toEqual(["constancia.exe", "rachas.dat", "habitos_x_dinero.dat"]);

  const today = page.getByRole("region", { name: /^hoy · \d+\/\d+$/ });
  await expect(today.getByRole("checkbox", { name: /Cocinar en casa/ })).toContainText("Comida");
  await expect(today).toContainText(/\d+%/);

  const consistency = page.getByRole("region", { name: "constancia.exe" });
  await expect(
    consistency.getByRole("img", { name: /^Mapa de calor de 12 semanas, / }),
  ).toBeVisible();
  await expect(consistency).toContainText("Menos");
  await expect(consistency).toContainText("Más");

  const streaks = page.getByRole("region", { name: "rachas.dat" });
  await expect(streaks).toContainText("Racha actual");
  await expect(streaks).toContainText("Récord");
  await expect(streaks).toContainText("vs. mes ant.");

  const money = page.getByRole("region", { name: "habitos_x_dinero.dat" });
  await expect(money.getByRole("listitem").filter({ hasText: "Cocinar en casa" })).toContainText(
    "Comida",
  );

  await expect(page.getByRole("checkbox", { name: /Cocinar en casa/ })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: /Meditar 10 min/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "EDITAR HÁBITOS" })).toHaveAttribute(
    "href",
    "/habitos/editar",
  );
});

test("Nuevo hábito abre el formulario de alta", async ({ page }) => {
  await loginAsDemo(page);
  await openHabits(page);
  await page.getByRole("link", { name: "Nuevo hábito" }).click();
  await expect(page).toHaveURL(/\/habitos\/editar\?nuevo=1$/);
  await expect(page.getByRole("heading", { level: 1, name: "Editar hábitos" })).toBeVisible();
  await expect(page.getByLabel("Nombre")).toBeVisible();
  await expect(page.getByRole("group", { name: "Rubros vinculados" })).toBeVisible();
  await expect(page.getByRole("button", { name: "+ HÁBITO" })).toHaveCount(0);
});

// El ojo solo cambia una cookie de la sesión (no el perfil): puede usar el demo.
test("el ojo oculta los montos de habitos_x_dinero.dat", async ({ page, browserName }) => {
  await loginAsDemo(page);
  await openHabits(page);
  const money = page.getByRole("region", { name: "habitos_x_dinero.dat" });
  // Control positivo: el seed tiene 14+ días de Cocinar en casa, así que hay promedios con monto.
  await expect(money).toContainText(/\$\d/);

  await page.getByRole("button", { name: "Ocultar montos" }).click();
  await expect(page.getByRole("button", { name: "Mostrar montos" })).toBeVisible();
  await expect(money).not.toContainText(/\$\d/);
  await expect(money).toContainText("$■■■■");

  // WebKit descarta la cookie Secure en http://localhost (ver inicio.spec.ts): la recarga solo se
  // prueba en Chromium. En el iPhone la app va por HTTPS.
  if (browserName === "webkit") return;
  await page.reload();
  await expect(money).toContainText("$■■■■");
  await expect(money).not.toContainText(/\$\d/);
});

// La barra de título de Window (32 px, ancho completo) queda fuera de la regla de 44 px.
test("los controles de /habitos miden al menos 44 px (barras de ventana: 32 px)", async ({
  page,
}) => {
  await loginAsDemo(page);
  await openHabits(page);
  const controls = [
    ...(await page.getByRole("button").all()),
    ...(await page.getByRole("checkbox").all()),
    ...(await page.getByRole("link").all()),
  ];
  expect(controls.length).toBeGreaterThan(0);
  for (const el of controls) {
    const name = (await el.getAttribute("aria-label")) ?? (await el.innerText());
    const box = await el.boundingBox();
    if (!box) continue; // sin caja (insignia de ambiente, etc.)
    if ((await el.getAttribute("aria-expanded")) !== null) {
      expect(Math.round(box.height), name).toBe(32);
    } else {
      expect(box.height, name).toBeGreaterThanOrEqual(43.5);
    }
  }
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe sin violaciones serious/critical en Hábitos (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await loginAsDemo(page);
    const blocking: unknown[] = [];
    for (const path of ["/habitos", "/habitos/editar"]) {
      if (path === "/habitos") await openHabits(page);
      else {
        await openEditor(page);
        await page.getByRole("button", { name: "+ HÁBITO" }).click();
        await expect(page.getByRole("group", { name: "Rubros vinculados" })).toBeVisible();
      }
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
