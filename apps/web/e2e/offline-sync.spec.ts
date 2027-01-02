/**
 * @adr ADR-0004 (v1.0.3 — Offline-First + Metered Guest Trial)
 * @nfr NFR-05 (100% persistencia offline-first en IndexedDB sin pérdida de sesiones)
 * Sprint 4 (T-34): Sesión Guest offline completa la cápsula de muestra y persiste en IndexedDB tras recargar.
 */

import { expect, test } from "@playwright/test";

test("T-34: sesión offline completa la muestra de Fundamentos, persiste en IndexedDB y bloquea Siguiente cápsula", async ({
  page,
  context
}) => {
  await page.goto("/");

  // 1. Entrar desde Landing en Modo Guest -> Practicar ahora (Fundamentos) y activar Inicio directo
  await page.getByRole("button", { name: "Probar gratis sin registro →" }).click();
  await page.getByRole("button", { name: "Practicar ahora →" }).click();
  await page.getByRole("button", { name: /3-2-1/ }).click();
  await expect(page.getByRole("button", { name: /Inicio directo/ })).toBeVisible();

  // 2. Cortar conexión de red (simular offline total)
  await context.setOffline(true);

  // 3. Completar la cápsula inicial de Fundamentos sin red (incluyendo 'ñ' ISO vía keydown real)
  const sampleText = "jjj fff jfj kkk ddd kdk asdf jklñ fjdk slañ jjj kkk";
  await page.evaluate(async (text) => {
    for (const ch of text) {
      const code =
        ch === " " ? "Space" : ch === "ñ" ? "Semicolon" : `Key${ch.toUpperCase()}`;
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: ch, code, bubbles: true })
      );
      await new Promise((r) => setTimeout(r, 8));
    }
  }, sampleText);
  await expect(page.getByRole("heading", { name: "¡Sesión completada!" })).toBeVisible();

  // 4. Al pulsar Siguiente cápsula como Guest tras agotar muestra -> abre Auth Gate
  await page.getByRole("button", { name: /Siguiente cápsula/ }).click();
  await expect(page.getByRole("dialog", { name: "Autenticación de usuario" })).toBeVisible();
  await page.getByRole("button", { name: "Cerrar" }).click();

  // 4b. State Restoration (Material Design 3): salir a Inicio y volver a Práctica limpia el resumen
  //     y abre el tablero READY con el siguiente ejercicio sugerido del programa.
  await page.getByRole("button", { name: "Inicio" }).click();
  await expect(page.getByRole("heading", { name: "Centro de Entrenamiento" })).toBeVisible();
  await page.getByRole("button", { name: "Práctica", exact: true }).click();
  await expect(page.getByRole("heading", { name: "¡Sesión completada!" })).not.toBeVisible();
  await expect(page.getByLabel("Tablero de mecanografía")).toBeVisible();

  // 5. Restaurar red y recargar: el historial local conserva la sesión en Estadísticas
  await context.setOffline(false);
  await page.reload();
  await page.getByRole("button", { name: "Probar gratis sin registro →" }).click();
  await page.getByRole("button", { name: "Estadísticas" }).click();
  await expect(page.getByText("Sobre 1 sesiones registradas")).toBeVisible();
});
