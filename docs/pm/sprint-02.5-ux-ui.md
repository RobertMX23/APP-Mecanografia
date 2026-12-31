# Plan de Sprint 2.5 — UX/UI Polish, Ergonomía Visual y Registro de Fixes

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.2.1`  
**Estado:** `Completado`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-30`  
**Plan Maestro:** [plan-desarrollo-sprints.md](./plan-desarrollo-sprints.md)  
**Guía de Agentes:** [AGENTS.md](../../AGENTS.md) (`v1.1.0`)  
**Impacto en Arquitectura / Contratos / ADRs / Variables:** **Ninguno** (0 cambios en `contracts/`, `ADRs` o `inventario-variables-contratos.md`).

---

## 1. Registro de Bugs y Mejoras Detectadas en Prueba Real (`localhost:5173`)

| ID | Etiqueta | Descripción / Causa Raíz | Corrección / Entregable | Estado |
| :-: | :--- | :--- | :--- | :---: |
| **`BUG-01`** | `[feat:core]` `[test]` | **Discrepancia WPM en `LiveHud` (`8`) vs. Resumen (`27.7`):** Al pulsar teclas tras `COMPLETED`, `buildIgnoredResult` recalculaba métricas usando `nowMs` actual en lugar de congelar en `completedAtMs`. | Congelar `computeMetrics` en `completedAtMs` cuando `status` es `COMPLETED` o `SYNCING` + test TDD en `typing-engine.test.ts`. | ✅ Hecho |
| **`BUG-02`** | `[feat:core]` `[test]` | **Fila numérica con códigos crudos (`Backquote`, `Digit1`–`Digit0`):** Faltaban etiquetas de fila numérica y teclas de control en `packages/keyboard-layouts/src/logical.ts`. | Completar mapa completo de teclas (`es-LA`, `es-ES`, `en-US`, `colemak`) + `resolveCodeForChar` + `formatCodeDisplayLabel` + test TDD. | ✅ Hecho |
| **`UX-01`** | `[feat:ui]` | **Scroll vertical que corta el teclado:** La tarjeta de resumen empujaba el teclado fuera de la pantalla. | Layout compacto *single-screen* (`100vh`) con Modo Foco al teclear y resumen integrado sobre el Board sin desplazar el teclado. | ✅ Hecho |
| **`UX-02`** | `[feat:ui]` | **Teclas lentas con nombres técnicos (`Semicolon`, `KeyL`):** El resumen mostraba `KeyboardEvent.code` en lugar del carácter del layout activo. | Mostrar etiqueta humana del layout activo (`Ñ · 361 ms`, `L · 464 ms`, `Espacio · 329 ms`). | ✅ Hecho |
| **`UX-03`** | `[feat:ui]` | **Sin guía de siguiente tecla ni mapa de calor:** El teclado solo iluminaba al pulsar. | Resaltar **siguiente tecla objetivo** (borde + dedo asignado), guía suave por dedo y **Mapa de Calor IKI** (verde/ámbar/rojo) al finalizar. | ✅ Hecho |
| **`UX-04`** | `[feat:ui]` | **Navegación con `<select>` largo y tema único:** Selector poco ergonómico. | Chips rápidos por Track (`Fundamentos`, `Positivo`, `Poesía`, `Correos`, `Código`, `AI Agents`) + selector de tema (**Oscuro / Claro / Terminal**). | ✅ Hecho |
| **`UX-05`** | `[feat:ui]` | **Pantalla de Resultados con espacio vacío y 6 KPIs planos:** Encabezado centrado verticalmente, labels partidos, jerga técnica (`IndexedDB`) y 2 filas apiladas. | Rediseño en `SessionSummary.tsx` + `styles.css`: 3 KPIs Hero, barra secundaria 1 línea, panel diagnóstico 2 columnas, formato `s`/`ms` humano y borde semántico (`estandar-ui-ux.md v1.0.2`). | ✅ Hecho |

---

## 2. Evidencia de Verificación y Cierre
* `npm run typecheck` → **0 errores** en los 4 workspaces.
* `npm test` (`vitest run`) → **3 archivos / 17 tests pasados (`32 ms`)** (incluyendo regresión `BUG-01` y `BUG-02`).
* `npm run build:web` (`vite build`) → **OK en `456 ms`** (`JS: 15.91 kB gzip`, `CSS: 2.18 kB gzip`).
* `.\.venv\Scripts\python.exe scripts/sync-architecture.py --check` → **OK**.

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | En progreso | Apertura de Sprint 2.5 con registro formal de `BUG-01`, `BUG-02` y mejoras `UX-01`–`UX-04` tras prueba en vivo. |
| `v1.1.0` | 2026-12-30 | Completado | Sprint 2.5 cerrado al 100%: `BUG-01`, `BUG-02`, `UX-01`–`UX-04` resueltos, `17/17` tests TDD y `vite build` (`15.91 kB gzip`) en verde. |
| `v1.2.0` | 2026-12-30 | Completado | Cierre de `BUG-003` (teclado 15.0u exacto ANSI/ISO/JIS), `BUG-004` (Board + WCAG 2.1 AA) y creación de `estandar-ui-ux.md v1.0.0` (`18/18` tests TDD). |
| `v1.2.1` | 2026-12-30 | Completado | Cierre de `BUG-005`, `BUG-006` y mejora `UX-05` (rediseño Pantalla de Resultados según `estandar-ui-ux.md v1.0.2`, `19/19` tests TDD). |
