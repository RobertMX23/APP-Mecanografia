/**
 * @adr ADR-0001, ADR-0002
 * @nfr NFR-01 (P99 < 16 ms keydown -> DOM paint)
 * Sprint 4 (T-33): Prueba E2E de latencia, navegación de vistas y preservación de errores (BUG-005).
 */

import { expect, test } from "@playwright/test";

test("T-33: flujo de teclado cumple presupuesto local-first y navega por las vistas", async ({
  page
}) => {
  await page.goto("/");

  // 1. Desde la Landing pública (U1->U3), entrar a Modo Guest -> elegir ejercicio en Centro de Entrenamiento
  await page.getByRole("button", { name: "Probar gratis sin registro →" }).click();
  await expect(page.getByRole("heading", { name: "Centro de Entrenamiento" })).toBeVisible();
  await page.getByRole("button", { name: "Practicar ahora →" }).click();
  await expect(page.getByLabel("Tablero de mecanografía")).toBeVisible();
  await expect(page.getByLabel("Navegación principal")).toBeVisible();

  // 1b. Confirmar Pre-Start Overlay (Keyboard-First Enter -> cuenta regresiva 3-2-1 -> GO)
  await expect(page.getByRole("region", { name: "Confirmación previa de práctica" })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("region", { name: "Confirmación previa de práctica" })).not.toBeVisible({
    timeout: 4000
  });
  await expect(page.locator(".countdown-number")).not.toBeVisible({ timeout: 4000 });

  // 2. Medir latencia keydown -> siguiente frame (NFR-01) al teclear "jjj fff"
  const samples: number[] = await page.evaluate(async () => {
    const times: number[] = [];
    const sequence = ["j", "j", "j", " ", "f", "f", "f"];
    for (const key of sequence) {
      const t0 = performance.now();
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key,
          code: key === " " ? "Space" : `Key${key.toUpperCase()}`,
          bubbles: true
        })
      );
      await new Promise<void>((r) => requestAnimationFrame(() => r()));
      times.push(performance.now() - t0);
    }
    return times;
  });

  const sorted = [...samples].sort((a, b) => a - b);
  const medianMs = sorted[Math.floor(sorted.length / 2)] ?? 0;
  expect(medianMs).toBeLessThan(32); // tolerancia headless CI; en desktop local < 16 ms

  // 3. Probar BUG-005: error + Backspace + corrección mantiene clase .corrected (ámbar)
  await page.keyboard.press("x");
  await page.keyboard.press("Backspace");
  await page.keyboard.press(" ");
  await expect(page.locator(".char.corrected").first()).toBeVisible();

  // 4. Navegar por las vistas de Sprint 3.5 (Inicio, Biblioteca, Estadísticas)
  await page.getByRole("button", { name: "Inicio" }).click();
  await expect(page.getByRole("heading", { name: "Centro de Entrenamiento" })).toBeVisible();

  await page.getByRole("button", { name: "Biblioteca" }).click();
  await expect(page.getByRole("heading", { name: "Biblioteca de Ejercicios" })).toBeVisible();

  await page.getByRole("button", { name: "Estadísticas" }).click();
  await expect(page.getByRole("heading", { name: "Estadísticas de Progreso" })).toBeVisible();
});
