import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("la home carga y muestra la ventana de la vitrina", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: /minimizar/i }).first()).toBeVisible();
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`axe sin violaciones serious/critical (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/");
    await expect(page.getByRole("button", { name: /minimizar/i }).first()).toBeVisible();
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

test("los elementos interactivos de GlassNav miden al menos 44 px de alto", async ({ page }) => {
  await page.goto("/");
  const items = page.locator("nav").getByRole("link");
  await expect(items).toHaveCount(5);
  for (const item of await items.all()) {
    const box = await item.boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  }
});
