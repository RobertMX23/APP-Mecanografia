# Plan de Sprint 1 — Scaffold, Contratos, Motor Code→Diagrama y Core Hexagonal

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.2.1`  
**Estado:** `Completado`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-31`  
**Plan Maestro:** [plan-desarrollo-sprints.md](./plan-desarrollo-sprints.md) (`T-01`–`T-14`)  
**Guía de Agentes:** [AGENTS.md](../../AGENTS.md) (`v1.2.0`)  
**Fase:** Fase 1 (MVP — 🟢 Ítem #1 del Semáforo)  
**Duración estimada:** `3 – 4 semanas`

---

## 1. Objetivo del Sprint
Construir el **cimiento técnico y runtime escalable** del monorepo polistack (`ADR-0006`) bajo **Contract-First + Clean Architecture + SWEBOK**, garantizando:
1. Contratos ejecutables (`SQL`, `OpenAPI v1`, `JSON Schema`) que gobiernan el código y **sincronizan automáticamente los diagramas y sus versiones**.
2. Núcleo hexagonal puro (`packages/keyboard-layouts` + `packages/typing-engine`) con **0 dependencias del DOM**, latencia `< 1 ms` en lógica y **100% TDD** en los 9 casos borde críticos.

---

## 2. Tablero de Tareas del Sprint 1

| # | IDs Plan Maestro | Etiqueta | Bloque | Tareas concretas | Estado | Criterio de Aceptación (*Definition of Done*) |
| :-: | :---: | :--- | :--- | :--- | :---: | :--- |
| **1.1** | `T-01`–`T-03` | `[scaffold/chore]` | **Scaffold del Monorepo & `.gitignore`** | `README.md`, `.gitignore` (incluyendo `.devtools/`, `.docs-cache/`, `tmp-diagrams/`, `.venv/`, `node_modules/`), `package.json` workspaces, `tsconfig.base.json` y estructura `ADR-0006`. | ✅ Hecho | Estructura creada; entornos aislados (`.venv\` + `node_modules\`) verificados. |
| **1.2** | `T-04`–`T-05` | `[contract]` | **Contratos Ejecutables (`contracts/`)** | `contracts/sql/001_init.sql` (8 tablas SQL + BigQuery), `contracts/openapi/v1.yaml` (8 endpoints `v1.0.1` con ATAM cerrado), `contracts/schemas/session-dto.schema.json`. | ✅ Hecho | Consistencia 1:1 con `inventario-variables-contratos.md` (`v1.0.3`) y auditoría ATAM (`v1.0.1`). |
| **1.3** | `T-06` | `[scaffold/chore]` `[docs]` | **Motor *Code → Diagrama* + `AGENTS.md`** | `scripts/sync-architecture.py` (`--sync`, `--check`, `--watch`, `--bump`) → regenera `erDiagram` y sube SemVer + botón **Animar flujo** en visor + `AGENTS.md` (`v1.1.0`, Google AIP-148 y plantilla Task Spec). | ✅ Hecho | Editar `001_init.sql` regenera el ERD y el visor en `localhost:8080` se actualiza en `< 2 s`. |
| **1.4** | `T-07` | `[scaffold/chore]` `[audit/validate]` | **CI / Quality Gates SWEBOK** | `.github/workflows/ci.yml`: `sync-architecture.py --check`, `npm run typecheck` y `npm test`. | ✅ Hecho | Workflow creado y validado localmente al 100%. |
| **1.5** | `T-08`–`T-10` | `[contract]` `[feat:core]` `[test]` | **`packages/keyboard-layouts`** | `PhysicalLayoutRegistry` (ANSI, ISO `IntlBackslash`, JIS `IntlYen`/`IntlRo`), `LogicalLayoutMapper` (`es-LA`, `es-ES`, `en-US`, `colemak`) y mapa ergonómico de dedos + tests TDD. | ✅ Hecho | `4/4` tests unitarios verdes (`4 ms`) + `tsc --noEmit` con 0 errores. |
| **1.6** | `T-11`–`T-14` | `[contract]` `[feat:core]` `[test]` | **`packages/typing-engine` (Hexagonal + TDD)** | `SessionControllerPort`, `ClockPort`, `TelemetrySinkPort`, `SessionStateMachine`, `GraphemeValidator` (ASCII 32–126 + Unicode NFC), `MetricsCalculator` (WPM/`avancePct`/`ikiMs`) e `IntegrityEvaluator` (`paste` guard). | ✅ Hecho | **0 imports DOM**; `8/8` suites cubriendo los **9 casos borde** en verde (`18 ms`) con `FakeClock`. |

---

## 3. Evidencia de Cierre y Verificación del Sprint 1

* **Entregables totales creados en Sprint 1:** **37 archivos nuevos** (`64` archivos versionados totales en `main`).
* **Entornos aislados locales:** `.venv\` (`Python 3.13.13`) y `node_modules\` (ambos excluidos en `.gitignore`).
* **Resultados de verificación ejecutados:**
  * `npm run typecheck` → **0 errores** (`@app-mecanografia/keyboard-layouts` + `@app-mecanografia/typing-engine`).
  * `npm test` (`vitest run`) → **2 archivos / 12 tests pasados (`22 ms`)**.
  * `.\.venv\Scripts\python.exe scripts/sync-architecture.py --check` → **OK (8 tablas SQL + BigQuery)**.
* **Commits de cierre en `origin/main`:** `ee5ef05` (CI + Core Hexagonal + TDD) y `dde5593` (regla de entornos aislados `.venv\` / `node_modules\` en `AGENTS.md`).

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | En progreso | Creación del plan detallado del Sprint 1 incluyendo el motor automático *Code → Diagrama* (`1.3`). |
| `v1.0.1` | 2026-12-30 | En progreso | Actualización de conteos tras cierre de auditoría ATAM (`8 tablas SQL + BigQuery`, `8 endpoints OpenAPI v1.0.1`, Tareas `1.1–1.3` completadas). |
| `v1.0.2` | 2026-12-30 | En progreso | Adoptadas etiquetas estándar Kanban/Scrum y enlace al Plan Maestro (`plan-desarrollo-sprints.md`). |
| `v1.1.0` | 2026-12-30 | Completado | Sprint 1 cerrado al 100% (`1.1–1.6` / `T-01–T-14`): CI, `keyboard-layouts` y `typing-engine` con `12/12` tests TDD y `tsc --noEmit` en verde. |
| `v1.2.0` | 2026-12-30 | Completado | Agregada columna `IDs Plan Maestro` (`T-01`–`T-14`) y Sección 3 con evidencia de cierre (37 archivos, `.venv\`, `AGENTS.md v1.1.0`, resultados de tests y commits). |
| `v1.2.1` | 2026-12-31 | Completado | Homologación V&V (`validate-pm-docs.py`): referencia actualizada a `AGENTS.md v1.2.0` (plantilla canónica de 7 columnas verificada). |
