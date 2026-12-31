# Plan de Sprint 2.5 — UX/UI Polish, Ergonomía Visual y Registro de Fixes

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.3.0`  
**Estado:** `Completado`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-31`  
**Plan Maestro:** [plan-desarrollo-sprints.md](./plan-desarrollo-sprints.md) *(sprint adicional entre Sprint 2 y Sprint 3 — sin alterar `T-01`–`T-50`)*  
**Guía de Agentes:** [AGENTS.md](../../AGENTS.md) (`v1.2.0`)  
**Registro de Bugs:** [registro-bugs-fixes.md](./registro-bugs-fixes.md) (`BUG-001`–`BUG-006`)  
**Estándar UI/UX:** [estandar-ui-ux.md](../arquitectura/estandar-ui-ux.md) (`v1.0.8`)

---

## 1. Objetivo del Sprint
Corregir los defectos funcionales y visuales detectados en las pruebas reales tras el Sprint 2 (`BUG-001`–`BUG-006`) y establecer el estándar ergonómico UI/UX (Material Design 3, WCAG 2.1 AA, teclado `15.0u` exacto ANSI/ISO/JIS y Pantalla de Resultados en 2 niveles) sin romper contratos SQL/OpenAPI.

---

## 2. Tablero de Tareas del Sprint 2.5

| # | IDs Plan Maestro | Etiqueta | Bloque | Tareas concretas | Estado | Criterio de Aceptación (*Definition of Done*) |
| :-: | :---: | :--- | :--- | :--- | :---: | :--- |
| **2.5.1** | `BUG-001` · `BUG-002` | `[feat:core]` `[test]` | **Congelamiento WPM y Etiquetas de Teclado** | Congelar `computeMetrics` en `completedAtMs` (`session-engine.ts`) y completar mapa de fila numérica + controles en `logical.ts` (`resolveCodeForChar`, `formatCodeDisplayLabel`). | ✅ Hecho | `17/17` tests TDD verdes con regresión `BUG-001` (`+15 s`) y `BUG-002`. |
| **2.5.2** | `UX-01`–`UX-04` | `[feat:ui]` | **Layout *Single-Screen* (`100vh`) + Temas + Heatmap IKI** | Layout compacto sin scroll que corte el teclado, Modo Foco, chips de Track, 3 temas (Oscuro/Claro/Terminal), resaltado de siguiente tecla objetivo y Mapa de Calor IKI. | ✅ Hecho | `vite build` verde (`15.91 kB gzip`) y etiquetas humanas (`Ñ`, `Espacio`). |
| **2.5.3** | `BUG-003` · `BUG-004` | `[feat:core]` `[feat:ui]` `[docs]` | **Geometría Teclado `15.0u` + WCAG 2.1 AA** | Estandarizar las 5 filas físicas ANSI/ISO/JIS a `15.0u` exactos (`physical.ts`), anclar Board arriba, paleta WCAG `>= 4.5:1` y crear `estandar-ui-ux.md`. | ✅ Hecho | Test TDD `sum(row) === 15.0` en `layouts.test.ts` (`18/18` verdes). |
| **2.5.4** | `BUG-005` · `BUG-006` | `[feat:core]` `[feat:ui]` `[test]` | **Trazabilidad de Errores (`everErrored`) + `CPM` + Repaso** | Preservar estado ámbar `CORRECTED` tras `Backspace` (`everErrored`), bloquear `Backspace` en `strict`, añadir `CPM`, botón **Repasar errores** y `border-bottom` uniforme en descendentes. | ✅ Hecho | `19/19` tests TDD verdes y regla WCAG 1.4.1 documentada (`estandar-ui-ux.md`). |
| **2.5.5** | `UX-05` | `[feat:ui]` `[docs]` | **Rediseño Pantalla de Resultados (M3 + NN/g)** | 3 KPIs Hero (`WPM Neto`, `Precisión`, `CPM`), barra secundaria 1 línea, panel diagnóstico 2 columnas, palabras completas sin abreviaturas forzadas y borde semántico. | ✅ Hecho | Verificado visualmente en navegador y documentado en `estandar-ui-ux.md`. |

---

## 3. Evidencia de Verificación y Cierre
* `npm run typecheck` → **0 errores** en los 4 workspaces.
* `npm test` (`vitest run`) → **3 archivos / 19 tests pasados** (incluyendo regresiones `BUG-001` a `BUG-006`).
* `npm run build:web` (`vite build`) → **OK en `456 ms`** (`JS: 15.91 kB gzip`, `CSS: 2.18 kB gzip`).
* `.\.venv\Scripts\python.exe scripts/sync-architecture.py --check` → **OK**.
* **Commits de cierre en `origin/main`:** `253e195` (`BUG-001`, `BUG-002`, `UX-01`–`UX-04`), `d307091` (`BUG-003`, `BUG-004`), `83e3f45` (`BUG-005`), `214d010` (`BUG-006`), `c196aa1` y `188814a` (`UX-05`).

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | En progreso | Apertura de Sprint 2.5 con registro formal de `BUG-001`, `BUG-002` y mejoras `UX-01`–`UX-04` tras prueba en vivo. |
| `v1.1.0` | 2026-12-30 | Completado | Sprint 2.5 cerrado al 100%: `BUG-001`, `BUG-002`, `UX-01`–`UX-04` resueltos, `17/17` tests TDD y `vite build` (`15.91 kB gzip`) en verde. |
| `v1.2.0` | 2026-12-30 | Completado | Cierre de `BUG-003` (teclado 15.0u exacto ANSI/ISO/JIS), `BUG-004` (Board + WCAG 2.1 AA) y creación de `estandar-ui-ux.md v1.0.0` (`18/18` tests TDD). |
| `v1.2.1` | 2026-12-30 | Completado | Cierre de `BUG-005`, `BUG-006` y mejora `UX-05` (rediseño Pantalla de Resultados según `estandar-ui-ux.md v1.0.2`, `19/19` tests TDD). |
| `v1.3.0` | 2026-12-31 | Completado | Homologación V&V (`validate-pm-docs.py`): plantilla canónica de 7 columnas en Sec. 2, normalización de IDs `BUG-001`–`BUG-006`, Sección 3 con commits SHA reales y referencia a `AGENTS.md v1.2.0`. |
