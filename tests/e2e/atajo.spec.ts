import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { loginAsDemo } from "./auth";

async function openAtajo(page: Page): Promise<void> {
  await page.goto("/ajustes/atajo");
  await expect(page.getByRole("heading", { level: 1, name: "Atajo de iOS" })).toBeVisible();
  await page.waitForLoadState("networkidle"); // hidratado: los botones ya responden
}

async function generate(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Generar token nuevo" }).click();
  await page.getByRole("button", { name: "Confirmar" }).click();
  await expect(page.getByTestId("capture-token")).toBeVisible();
}

// Regenerar el token muta el estado compartido del usuario demo: solo en un proyecto y en serie.
const MUTATES_DEMO = "muta estado compartido del demo";
test.describe.configure({ mode: "serial" });

test("la guía completa está en la pantalla, con clave que cambia en cada ejecución", async ({
  page,
}) => {
  await loginAsDemo(page);
  await openAtajo(page);
  const guide = page.locator("ol");
  await expect(guide.getByText(/Fecha actual y luego Formatear fecha/)).toBeVisible();
  await expect(guide.getByText(/^Número aleatorio: entre 1 y 999999999./)).toBeVisible();
  await expect(page.getByText(/UUID/)).toHaveCount(0);
  await expect(page.getByText(/revisa MOVS › filtro iPhone/)).toBeVisible();
});

test("generar token lo muestra una vez y al recargar ya no", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "chromium", MUTATES_DEMO);
  await loginAsDemo(page);
  await openAtajo(page);
  await generate(page);

  const token = (await page.getByTestId("capture-token").textContent()) ?? "";
  expect(token).toMatch(/^dfk_[A-Za-z0-9_-]{43}$/);
  await expect(page.getByText("Guárdalo en el Atajo ahora; no se vuelve a mostrar.")).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Atajo de iOS" })).toBeVisible();
  await expect(page.getByTestId("capture-token")).toHaveCount(0);
  await expect(page.getByText(/^Activo · creado/)).toBeVisible();
  await expect(page.getByText(token)).toHaveCount(0);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe sin violaciones serious/critical en /ajustes/atajo (${colorScheme})`, async ({
    page,
  }, testInfo) => {
    await page.emulateMedia({ colorScheme });
    await loginAsDemo(page);
    await openAtajo(page);

    const check = async () => {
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
    };

    await check();
    // El estado con token recién generado se revisa solo en chromium (regenerar muta el demo).
    if (testInfo.project.name === "chromium") {
      await generate(page);
      await check();
    }
  });
}
