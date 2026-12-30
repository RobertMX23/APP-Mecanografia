# Plan de Sprint 1 — Scaffold, Contratos, Motor Code→Diagrama y Core Hexagonal

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.1.0`  
**Estado:** `Completado`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-30`  
**Plan Maestro:** [plan-desarrollo-sprints.md](./plan-desarrollo-sprints.md)  
**Fase:** Fase 1 (MVP — 🟢 Ítem #1 del Semáforo)  
**Duración estimada:** `3 – 4 semanas`

---

## 1. Objetivo del Sprint
Construir el **cimiento técnico y runtime escalable** del monorepo polistack (`ADR-0006`) bajo **Contract-First + Clean Architecture + SWEBOK**, garantizando:
1. Contratos ejecutables (`SQL`, `OpenAPI v1`, `JSON Schema`) que gobiernan el código y **sincronizan automáticamente los diagramas y sus versiones**.
2. Núcleo hexagonal puro (`packages/keyboard-layouts` + `packages/typing-engine`) con **0 dependencias del DOM**, latencia `< 1 ms` en lógica y **100% TDD** en los 9 casos borde críticos.

---

## 2. Tablero de Tareas del Sprint 1

| # | Etiqueta | Bloque | Tareas concretas | Estado | Criterio de Aceptación (*Definition of Done*) |
| :-: | :--- | :--- | :--- | :---: | :--- |
| **1.1** | `[scaffold/chore]` | **Scaffold del Monorepo & `.gitignore`** | `README.md`, `.gitignore` (incluyendo `.devtools/`, `.docs-cache/`, `tmp-diagrams/`), `package.json` workspaces, `tsconfig.base.json` y estructura `ADR-0006`. | ✅ Hecho | Estructura creada; `npm install` y `tsc --noEmit` pasan en limpio. |
| **1.2** | `[contract]` | **Contratos Ejecutables (`contracts/`)** | `contracts/sql/001_init.sql` (8 tablas SQL + BigQuery), `contracts/openapi/v1.yaml` (8 endpoints `v1.0.1` con ATAM cerrado), `contracts/schemas/session-dto.schema.json`. | ✅ Hecho | Consistencia 1:1 con `inventario-variables-contratos.md` (`v1.0.3`) y auditoría ATAM (`v1.0.1`). |
| **1.3** | `[scaffold/chore]` `[docs]` | **Motor *Code → Diagrama + Versionado*** | `scripts/sync-architecture.py` (`--sync`, `--check`, `--watch`, `--bump`) que parsea `001_init.sql` → regenera `erDiagram` en `modelo-datos-erd.md` y sube versión SemVer + botón **Animar flujo** en `docs/viewer/index.html`. | ✅ Hecho | Editar `001_init.sql` regenera el ERD y el visor en `localhost:8080` se actualiza en `< 2 s`. |
| **1.4** | `[scaffold/chore]` `[audit/validate]` | **CI / Quality Gates SWEBOK** | `.github/workflows/ci.yml` con filtros por ruta: lint, `tsc --noEmit`, `vitest` y `python scripts/sync-architecture.py --check`. | ✅ Hecho | Workflow verde protegiendo sincronía código ↔ diagramas. |
| **1.5** | `[contract]` `[feat:core]` `[test]` | **`packages/keyboard-layouts`** | `PhysicalLayoutRegistry` (ANSI, ISO con `IntlBackslash`, JIS), `LogicalLayoutMapper` (`es-LA`, `es-ES`, `en-US`, `colemak`) y mapa de dedos + tests unitarios. | ✅ Hecho | `4/4` tests unitarios verdes para ANSI/ISO/JIS y asignación de dedos. |
| **1.6** | `[contract]` `[feat:core]` `[test]` | **`packages/typing-engine` (Hexagonal + TDD)** | `SessionControllerPort`, `ClockPort`, `TelemetrySinkPort`, `SessionStateMachine`, `GraphemeValidator` (ASCII + Unicode NFC), `MetricsCalculator` y `IntegrityEvaluator` (`paste` guard + `ikiMs`). | ✅ Hecho | 0 imports DOM; `8/8` tests cubriendo los **9 casos borde** en verde (`18 ms`) con `FakeClock`. |

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | En progreso | Creación del plan detallado del Sprint 1 incluyendo el motor automático *Code → Diagrama* (`1.3`). |
| `v1.0.1` | 2026-12-30 | En progreso | Actualización de conteos tras cierre de auditoría ATAM (`8 tablas SQL + BigQuery`, `8 endpoints OpenAPI v1.0.1`, Tareas `1.1–1.3` completadas). |
| `v1.0.2` | 2026-12-30 | En progreso | Adoptadas etiquetas estándar Kanban/Scrum y enlace al Plan Maestro (`plan-desarrollo-sprints.md`). |
| `v1.1.0` | 2026-12-30 | Completado | Sprint 1 cerrado al 100% (`1.1–1.6` / `T-01–T-14`): CI, `keyboard-layouts` y `typing-engine` con `12/12` tests TDD y `tsc --noEmit` en verde. |
