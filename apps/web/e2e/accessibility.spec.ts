/**
 * @adr ADR-0001, ADR-0002
 * @contract docs/arquitectura/estandar-ui-ux.md (WCAG 2.1 AA >= 4.5:1)
 * @nfr NFR-02 (Accesibilidad automatizada en CI con @axe-core/playwright)
 * FASE-A: Auditoría automatizada WCAG 2.1 AA sobre las vistas principales de APP-Mecanografia.
 */

import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function assertNoSeriousWcagViolations(page: Page, viewLabel: string): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();

  const blocking = results.violations.filter(
    (v) => v.impact === "critical" || v.impact === "serious"
  );

  if (blocking.length > 0) {
    const summary = blocking
      .map(
        (v) =>
          `[${v.impact?.toUpperCase()}] ${v.id}: ${v.help} (${v.nodes.length} nodo(s) -> ${v.nodes
            .slice(0, 2)
            .map((n) => n.target.join(" "))
            .join("; ")})`
      )
      .join("\n");
    throw new Error(`Violaciones WCAG 2.1 AA en "${viewLabel}":\n${summary}`);
  }
}

test("FASE-A: auditoría WCAG 2.1 AA (axe-core) sin violaciones critical/serious en las vistas principales", async ({
  page
}) => {
  // 1. Landing pública
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Probar gratis sin registro →" })).toBeVisible();
  await assertNoSeriousWcagViolations(page, "Landing Pública");

  // 2. Inicio (Centro de Entrenamiento)
  await page.getByRole("button", { name: "Probar gratis sin registro →" }).click();
  await expect(page.getByRole("heading", { name: "Centro de Entrenamiento" })).toBeVisible();
  await assertNoSeriousWcagViolations(page, "Inicio (Centro de Entrenamiento)");

  // 3. Práctica (Tablero + Teclado Visual)
  await page.getByRole("button", { name: "Practicar ahora →" }).click();
  await expect(page.getByLabel("Tablero de mecanografía")).toBeVisible();
  await assertNoSeriousWcagViolations(page, "Práctica (Tablero + Teclado)");

  // 4. Biblioteca
  await page.getByRole("button", { name: "Biblioteca", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Biblioteca de Ejercicios" })).toBeVisible();
  await assertNoSeriousWcagViolations(page, "Biblioteca");

  // 5. Estadísticas
  await page.getByRole("button", { name: "Estadísticas" }).click();
  await expect(page.getByRole("heading", { name: "Estadísticas de Progreso" })).toBeVisible();
  await assertNoSeriousWcagViolations(page, "Estadísticas");

  // 6. Medallas / Certificación
  await page.getByRole("button", { name: "Medallas" }).click();
  await assertNoSeriousWcagViolations(page, "Medallas / Certificación");

  // 7. Arcade (WordTris / CodeTris)
  const arcadeBtn = page.getByRole("button", { name: /Arcade/i });
  if (await arcadeBtn.isVisible()) {
    await arcadeBtn.click();
    await assertNoSeriousWcagViolations(page, "Modo Arcade (WordTris)");
  }
});
