/**
 * @adr ADR-0004
 * @nfr NFR-05 (100% persistencia offline-first en IndexedDB sin pérdida de sesiones)
 * Sprint 4 (T-34): Sesión completada sin red persiste tras recarga en IndexedDB.
 */

import { expect, test } from "@playwright/test";

test("T-34: sesión offline completa un texto personalizado y persiste en IndexedDB tras recargar", async ({
  page,
  context
}) => {
  await page.goto("/");

  // 1. Entrar desde Landing en Modo Guest -> Biblioteca -> Texto personalizado ("abc")
  await page.getByRole("button", { name: "Probar gratis sin registro →" }).click();
  await page.getByRole("button", { name: "Biblioteca" }).click();
  await page.getByRole("button", { name: "+ Texto personalizado" }).click();
  await page.getByPlaceholder("Título del ejercicio (opcional)").fill("Prueba Offline");
  await page
    .getByPlaceholder(/Pega o escribe aquí/)
    .fill("abc");
  await page.getByRole("button", { name: "Practicar este texto →" }).click();

  // 2. Cortar conexión de red (simular offline total)
  await context.setOffline(true);

  // 3. Completar la cápsula sin red
  await page.keyboard.type("abc", { delay: 60 });
  await expect(page.getByRole("heading", { name: "¡Sesión completada!" })).toBeVisible();

  // 4. Restaurar red y recargar: el historial local debe conservar la sesión en Estadísticas
  await context.setOffline(false);
  await page.reload();
  await page.getByRole("button", { name: "Probar gratis sin registro →" }).click();
  await page.getByRole("button", { name: "Estadísticas" }).click();
  await expect(page.getByText(/Sobre 1 sesiones registradas|1 sesión/)).toBeVisible();
});
