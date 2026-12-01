import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { loginAsDemo } from "./auth";

test("la home carga y muestra la ventana de la vitrina", async ({ page }) => {
  await loginAsDemo(page);
  await expect(page.getByRole("button", { name: /minimizar/i }).first()).toBeVisible();
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe sin violaciones serious/critical (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await loginAsDemo(page);
    await expect(page.getByRole("button", { name: /minimizar/i }).first()).toBeVisible();
    await expect(page).toHaveTitle(/Duckfi/); // el título llega por streaming
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    const blocking = results.violations.filter(
      (v) => v.impact === "serious" || v.impact === "critical",
    );
    expect(
      blocking.map((v) => ({
        id: v.id,
        impact: v.impact,
        nodes: v.nodes.map((n) => ({ target: n.target, summary: n.failureSummary })),
      })),
    ).toEqual([]);
  });
}

test("GlassNav muestra INICIO, MOVS, HÁBITOS, METAS y el FAB, todos de al menos 44 px", async ({
  page,
}) => {
  await loginAsDemo(page);
  const nav = page.getByRole("navigation", { name: /principal/i });
  for (const label of ["INICIO", "MOVS", "HÁBITOS", "METAS"]) {
    await expect(nav.getByRole("link", { name: new RegExp(label, "i") })).toBeVisible();
  }
  await expect(nav.getByRole("link", { name: "Nuevo movimiento" })).toBeVisible();
  const items = nav.getByRole("link");
  await expect(items).toHaveCount(5);
  for (const item of await items.all()) {
    const box = await item.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  }
});

// La barra de título de Window (32 px, ancho completo) queda fuera de la regla de 44 px: ver Window.tsx.
test("la barra de título de Window es de 32 px y es el botón de minimizar", async ({ page }) => {
  await loginAsDemo(page);
  const bar = page.getByRole("button", { name: /minimizar/i }).first();
  const box = await bar.boundingBox();
  expect(Math.round(box?.height ?? 0)).toBe(32);
});

test("hidratación OK bajo la CSP: el botón minimizar alterna a restaurar", async ({ page }) => {
  const cspErrors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" && /content security policy/i.test(m.text())) cspErrors.push(m.text());
  });
  await loginAsDemo(page);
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
