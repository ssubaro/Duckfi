import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { FORMATTED_AMOUNT, loginAsDemo } from "./auth";

const DEFAULT_SEED_ACCOUNT = "Débito Banco Pato";

// Las pruebas que mutan estado del usuario demo que otras pruebas leen (cuenta predeterminada,
// sesión) corren solo en chromium: los dos proyectos comparten el mismo usuario en paralelo.
const MUTATES_DEMO = "muta estado compartido del demo";

function unique(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
}

async function open(page: Page, path: string, heading: string): Promise<void> {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
  await page.waitForLoadState("networkidle"); // hidratado: los botones ya responden
}

test("rubros: crear, renombrar, archivar y restaurar", async ({ page }) => {
  await loginAsDemo(page);
  await open(page, "/ajustes/rubros", "Rubros");
  const name = unique("Prueba");
  const renamed = `${name}-r`;

  await page.getByRole("button", { name: "+ RUBRO" }).click();
  await page.getByLabel("Nombre").fill(name);
  await page.getByRole("radio", { name: "Color 3" }).click();
  await page.getByRole("button", { name: "Crear rubro" }).click();

  const expenses = page.getByRole("region", { name: "Gastos" });
  await expect(expenses.getByText(name, { exact: true })).toBeVisible();

  await page.getByRole("button", { name: `Editar ${name}` }).click();
  await page.getByLabel("Nombre").fill(renamed);
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(expenses.getByText(renamed, { exact: true })).toBeVisible();

  // Archivar: sale de la lista activa y aparece en "Archivados" con Restaurar.
  await page.getByRole("button", { name: `Archivar ${renamed}` }).click();
  await expect(expenses.getByText(renamed, { exact: true })).toHaveCount(0);
  const archived = page.getByRole("region", { name: "Archivados" });
  await expect(archived.getByText(renamed, { exact: true })).toBeVisible();

  // Restaurar la devuelve a la lista activa; se deja archivada para no ensuciar el seed.
  await page.getByRole("button", { name: `Restaurar ${renamed}` }).click();
  await expect(expenses.getByText(renamed, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: `Archivar ${renamed}` }).click();
  await expect(archived.getByText(renamed, { exact: true })).toBeVisible();

  // /ajustes (lectura con includeArchived: false) tampoco la muestra.
  await open(page, "/ajustes", "Ajustes");
  await expect(page.getByText(renamed, { exact: true })).toHaveCount(0);
});

test("rubros: un nombre vacío muestra el error junto al formulario", async ({ page }) => {
  await loginAsDemo(page);
  await open(page, "/ajustes/rubros", "Rubros");
  await page.getByRole("button", { name: "+ RUBRO" }).click();
  await page.getByRole("button", { name: "Crear rubro" }).click();
  await expect(page.locator("form").getByRole("alert")).toHaveText("Escribe un nombre");
});

test("cuentas: crear con saldo negativo, usar en el Atajo y archivar quita el predeterminado", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", MUTATES_DEMO);
  await loginAsDemo(page);
  await open(page, "/ajustes/cuentas", "Cuentas");
  const name = unique("Cuenta");

  await page.getByRole("button", { name: "+ CUENTA" }).click();
  await page.getByLabel("Nombre").fill(name);
  await page.getByRole("radio", { name: "Crédito" }).click();
  await page.getByLabel("Saldo inicial").fill("-1,500");
  await page.getByRole("button", { name: "Crear cuenta" }).click();

  const row = page.getByRole("listitem").filter({ hasText: name });
  await expect(row).toContainText("Crédito");
  await expect(row).toContainText("−$1,500");

  await page.getByRole("button", { name: `Usar en el Atajo: ${name}` }).click();
  await expect(row).toContainText("Usada en el Atajo");

  await page.getByRole("button", { name: `Archivar ${name}` }).click();
  const archived = page.getByRole("region", { name: "Archivadas" });
  const archivedRow = archived.getByRole("listitem").filter({ hasText: name });
  await expect(archivedRow).toBeVisible();
  await expect(archivedRow).not.toContainText("Usada en el Atajo");

  // Restaura el predeterminado del seed.
  await page.getByRole("button", { name: `Usar en el Atajo: ${DEFAULT_SEED_ACCOUNT}` }).click();
  await expect(page.getByRole("listitem").filter({ hasText: DEFAULT_SEED_ACCOUNT })).toContainText(
    "Usada en el Atajo",
  );
});

// El ojo es una cookie Secure: WebKit la descarta en http://localhost (ver inicio.spec.ts).
test("cuentas: en modo privado el saldo inicial se oculta y editar no lo pierde", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", "cookie de privacidad: solo chromium");
  await loginAsDemo(page);
  await open(page, "/ajustes/cuentas", "Cuentas");
  const name = unique("Cuenta");
  const renamed = `${name}-r`;

  await page.getByRole("button", { name: "+ CUENTA" }).click();
  await page.getByLabel("Nombre").fill(name);
  await page.getByLabel("Saldo inicial").fill("1,500");
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.getByRole("listitem").filter({ hasText: name })).toContainText("$1,500");

  try {
    // El ojo vive en el encabezado de Inicio; la cookie vale para toda la sesión.
    await page.goto("/");
    await page.getByRole("button", { name: "Ocultar montos" }).click();
    await expect(page.getByRole("button", { name: "Mostrar montos" })).toBeVisible();

    // Ni el HTML ni el payload RSC llevan saldos con formato.
    expect(await (await page.request.get("/ajustes/cuentas")).text()).not.toMatch(
      FORMATTED_AMOUNT,
    );
    await open(page, "/ajustes/cuentas", "Cuentas");
    await expect(page.getByRole("listitem").filter({ hasText: name })).toContainText(
      "Débito · $■■■■",
    );

    // Editar solo el nombre: el campo empieza vacío y el saldo guardado no cambia.
    await page.getByRole("button", { name: `Editar ${name}` }).click();
    const balance = page.getByLabel("Saldo inicial");
    await expect(balance).toHaveValue("");
    await expect(balance).toHaveAttribute("placeholder", "Oculto en modo privado");
    await page.getByLabel("Nombre").fill(renamed);
    await page.getByRole("button", { name: "Guardar" }).click();
    const row = page.getByRole("listitem").filter({ hasText: renamed });
    await expect(row).toContainText("$■■■■");

    await page.goto("/");
    await page.getByRole("button", { name: "Mostrar montos" }).click();
    await expect(page.getByRole("button", { name: "Ocultar montos" })).toBeVisible();
    await open(page, "/ajustes/cuentas", "Cuentas");
    await expect(row).toContainText("Débito · $1,500");
  } finally {
    // Sale del modo privado si la prueba falló a medias y archiva la cuenta.
    await page.goto("/");
    const eye = page.getByRole("button", { name: /^(Mostrar|Ocultar) montos$/ });
    await expect(eye).toBeVisible();
    if ((await eye.getAttribute("aria-label")) === "Mostrar montos") {
      await eye.click();
      await expect(page.getByRole("button", { name: "Ocultar montos" })).toBeVisible();
    }
    await open(page, "/ajustes/cuentas", "Cuentas");
    const archive = page.getByRole("button", { name: new RegExp(`^Archivar ${name}`) });
    await archive.click();
    await expect(
      page.getByRole("region", { name: "Archivadas" }).getByText(new RegExp(`^${name}`)),
    ).toBeVisible();
  }
});

test("el largo máximo de los nombres coincide con el esquema", async ({ page }) => {
  await loginAsDemo(page);
  await open(page, "/ajustes/rubros", "Rubros");
  await page.getByRole("button", { name: "+ RUBRO" }).click();
  await expect(page.getByLabel("Nombre")).toHaveAttribute("maxlength", "40");
  await open(page, "/ajustes/cuentas", "Cuentas");
  await page.getByRole("button", { name: "+ CUENTA" }).click();
  await expect(page.getByLabel("Nombre")).toHaveAttribute("maxlength", "60");
});

test("cuentas: un saldo inválido muestra el error", async ({ page }) => {
  await loginAsDemo(page);
  await open(page, "/ajustes/cuentas", "Cuentas");
  await page.getByRole("button", { name: "+ CUENTA" }).click();
  await page.getByLabel("Nombre").fill(unique("Mala"));
  await page.getByLabel("Saldo inicial").fill("1.234");
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.locator("form").getByRole("alert")).toContainText("Saldo inválido");
});

test("Ajustes muestra las ventanas de F1 y sus enlaces", async ({ page }) => {
  await loginAsDemo(page);
  await open(page, "/ajustes", "Ajustes");
  await expect(page.getByRole("link", { name: "Volver a Inicio" })).toHaveAttribute("href", "/");
  for (const title of ["cuenta.usr", "rubros.txt", "cuentas.dat", "atajo_ios.lnk"]) {
    await expect(page.getByRole("region", { name: title })).toBeVisible();
  }
  await expect(page.getByRole("button", { name: "SALIR" })).toBeVisible();
  await expect(page.getByRole("link", { name: /EDITAR RUBROS/ })).toHaveAttribute(
    "href",
    "/ajustes/rubros",
  );
  await expect(page.getByRole("link", { name: /EDITAR CUENTAS/ })).toHaveAttribute(
    "href",
    "/ajustes/cuentas",
  );
  await expect(page.getByRole("link", { name: /guía del Atajo/i })).toHaveAttribute(
    "href",
    "/ajustes/atajo",
  );
});

test("SALIR cierra la sesión y lleva a /login", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", MUTATES_DEMO);
  await loginAsDemo(page);
  await open(page, "/ajustes", "Ajustes");
  await page.getByRole("button", { name: "SALIR" }).click();
  await expect(page).toHaveURL(/\/login$/);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe sin violaciones serious/critical en Ajustes (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await loginAsDemo(page);
    const pages = [
      { path: "/ajustes", heading: "Ajustes", open: null },
      { path: "/ajustes/rubros", heading: "Rubros", open: "+ RUBRO" },
      { path: "/ajustes/cuentas", heading: "Cuentas", open: "+ CUENTA" },
    ];
    for (const { path, heading, open: openButton } of pages) {
      await open(page, path, heading);
      for (const withForm of openButton ? [false, true] : [false]) {
        if (withForm && openButton) {
          await page.getByRole("button", { name: openButton }).click();
          await expect(page.getByLabel("Nombre")).toBeVisible();
        }
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze();
        const blocking = results.violations.filter(
          (v) => v.impact === "serious" || v.impact === "critical",
        );
        expect(
          blocking.map((v) => ({
            path,
            withForm,
            id: v.id,
            nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })),
          })),
        ).toEqual([]);
      }
    }
  });
}

test("los controles de Ajustes miden al menos 44 px", async ({ page }) => {
  await loginAsDemo(page);
  await open(page, "/ajustes/rubros", "Rubros");
  const buttons = page.getByRole("main").getByRole("button");
  const links = page.getByRole("main").getByRole("link");
  for (const el of [...(await buttons.all()), ...(await links.all())]) {
    const name = (await el.getAttribute("aria-label")) ?? (await el.innerText());
    if (/minimizar|restaurar [a-z]+\.txt/i.test(name)) continue; // barra de Window: 32 px por decisión
    const box = await el.boundingBox();
    expect(box?.height ?? 0, name).toBeGreaterThanOrEqual(43.5);
  }
});
