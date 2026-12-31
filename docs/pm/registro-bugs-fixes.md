# Registro Centralizado de Bugs y Fixes (Estándar IEEE 1044 / SWEBOK)

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.0.0`  
**Estado:** `Baseline`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-30`  
**Guía de Agentes:** [AGENTS.md](../../AGENTS.md)

---

## 1. Estándar de Gestión de Defectos
1. **ID correlativo único:** `BUG-001`, `BUG-002`, `BUG-003`... (acumulativo durante toda la vida del proyecto).
2. **Niveles de severidad:**
   * 🔴 **Crítica (P0):** Caída de app, pérdida de datos o fallo de seguridad/antifraude.
   * 🟠 **Alta (P1):** Cálculo erróneo de métricas, bloqueo de escritura o ruptura de teclado ANSI/ISO.
   * 🟡 **Media (P2):** Degradación UX/UI o etiqueta incorrecta sin pérdida funcional.
   * 🟢 **Baja (P3):** Ajuste cosmético menor.
3. **Regla de Cierre (Definition of Done de un Bug):**
   * Evaluar explícitamente si impacta `contracts/`, `ADRs` o `inventario-variables-contratos.md`.
   * Ningún bug de lógica (`packages/*`, `services/*`) se marca `✅ Cerrado` sin **test de regresión en verde**.
   * Registrar el **commit SHA** de cierre.

---

## 2. Bitácora Acumulativa de Bugs

| ID | Severidad | Sprint / Módulo | Síntoma y Causa Raíz | Impacto en Contratos / ADRs | Corrección y Test de Regresión | Estado / Commit |
| :-: | :---: | :--- | :--- | :---: | :--- | :---: |
| **`BUG-001`** | 🟠 Alta | Sprint 2.5 · `packages/typing-engine` | **WPM divergía entre HUD (`8`) y Resumen (`27.7`):** Al pulsar teclas tras `COMPLETED`, `buildIgnoredResult` recalculaba métricas usando `nowMs` en vez de congelar en `completedAtMs`. | Ninguno | Congelado `effectiveNowMs = completedAtMs` en `session-engine.ts` + test de regresión (`+15 s`) en `typing-engine.test.ts`. | ✅ Cerrado (`253e195`) |
| **`BUG-002`** | 🟡 Media | Sprint 2.5 · `packages/keyboard-layouts` | **Fila numérica mostraba códigos crudos (`Backquote`, `Digit1`–`Digit0`):** Faltaban etiquetas de fila numérica y teclas de control en `logical.ts`. | Ninguno | Completados mapas de fila numérica y controles (`es-LA`, `es-ES`, `en-US`, `colemak`) + `resolveCodeForChar` + `formatCodeDisplayLabel` + test en `layouts.test.ts`. | ✅ Cerrado (`253e195`) |

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Baseline | Creación del registro centralizado estándar IEEE 1044 / SWEBOK con migración de `BUG-001` y `BUG-002` cerrados en Sprint 2.5. |
