# Plan de Sprint 2 — `content-packs`, Landing *Try-before-Login* y Board `< 16 ms` (SolidJS)

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.1.1`  
**Estado:** `Completado`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-31`  
**Plan Maestro:** [plan-desarrollo-sprints.md](./plan-desarrollo-sprints.md) (`T-15`–`T-24`)  
**Guía de Agentes:** [AGENTS.md](../../AGENTS.md) (`v1.2.0`)  
**Fase:** Fase 1 (MVP — 🟢 Ítems #2, #3 y #4 del Semáforo)  
**Duración estimada:** `3 – 4 semanas`

---

## 1. Objetivo del Sprint
Entregar la **primera versión visual jugable y *local-first* (`< 16 ms`)** en navegador (`apps/web` con **TypeScript + SolidJS**, `ADR-0002`), conectada al núcleo hexagonal del Sprint 1 y alimentada por `packages/content-packs` (los **4 tracks del MVP** + persistencia *Guest* en `IndexedDB`).

---

## 2. Tablero de Tareas del Sprint 2

| # | IDs Plan Maestro | Etiqueta | Bloque | Tareas concretas | Estado | Criterio de Aceptación (*Definition of Done*) |
| :-: | :---: | :--- | :--- | :--- | :---: | :--- |
| **2.1** | `T-15`–`T-16` | `[feat:core]` `[test]` | **`packages/content-packs`** | Cápsulas semilla *offline* (Progresivo `jjj/kkk` → Frases positivas → Poesía → Correos; Código C, C++, Lisp; AI-Era JSON, Scripts CLI, Prompts para AI Agents) + tests NFC/ASCII. | ✅ Hecho | 0 imports DOM; 10 cápsulas normalizadas a NFC/ASCII y `4/4` tests verdes. |
| **2.2** | `T-17`–`T-18` | `[scaffold/chore]` `[feat:core]` | **Scaffold `apps/web` (SolidJS) + Adaptadores** | Vite + TypeScript + SolidJS (`"x-architecture"`), `DomInputAdapter`, `BrowserClockAdapter` y `IndexedDbStorageAdapter` (*Guest / offline*). | ✅ Hecho | `tsc --noEmit` + `vite build` limpios y adaptadores desacoplados del core. |
| **2.3** | `T-19`–`T-20` | `[feat:ui]` | **Board `< 16 ms` + Teclado Visual ANSI/ISO/JIS** | `TypingBoard.tsx` (mutación granular `O(1)`, caret `translate3d`, resaltado de sintaxis) + `VisualKeyboard.tsx` sincronizado por `KeyboardEvent.code` + dedo. | ✅ Hecho | Cero re-render global por tecla; tecla ISO `IntlBackslash` visible en modo ISO. |
| **2.4** | `T-21`–`T-23` | `[feat:ui]` `[feat:core]` | **Landing *Try-before-Login* + HUD + Guest `IndexedDB`** | `App.tsx` (escribir en `< 5 s` sin registro + barra 1-clic Teclado/Track), `LiveHud.tsx` (`avancePct`, WPM, precisión, racha), `SessionSummary.tsx` (teclas lentas IKI) y persistencia *Guest* en `IndexedDB`. | ✅ Hecho | Flujo completo sin red (`NFR-05`) e historial persistente en navegador. |
| **2.5** | `T-24` | `[test]` `[audit/validate]` | **Verificación y Cierre Sprint 2** | `npm run typecheck`, `npm test`, `npm run build:web`, `sync-architecture.py --check` y actualización de CI (`.github/workflows/ci.yml`). | ✅ Hecho | Todos los Quality Gates en verde; bundle gzip `14.78 kB`. |

---

## 3. Evidencia de Cierre y Verificación del Sprint 2

* **Entornos aislados locales:** `node_modules\` (SolidJS + Vite + Vitest + TS) y `.venv\` (`Python 3.13.13`).
* **Resultados de verificación ejecutados:**
  * `npm run typecheck` → **0 errores** en los 4 workspaces (`content-packs`, `keyboard-layouts`, `typing-engine`, `web`).
  * `npm test` (`vitest run`) → **3 archivos / 16 tests pasados (`26 ms`)**.
  * `npm run build:web` (`vite build`) → **OK en `1.10 s`** (`JS: 14.78 kB gzip`, `CSS: 1.66 kB gzip`).
  * `.\.venv\Scripts\python.exe scripts/sync-architecture.py --check` → **OK (8 tablas SQL + BigQuery)**.
* **URL local de prueba en vivo:** `http://localhost:5173/` (`npm run dev:web`) · actualmente servido en Docker `http://localhost:3000/`.
* **Commits de cierre en `origin/main`:** `de22378` (Sprint 2 `T-15`–`T-24`: `content-packs`, `apps/web` SolidJS `< 16 ms`, `IndexedDB` y `16/16` tests TDD).

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | En progreso | Creación del plan detallado del Sprint 2 (`T-15`–`T-24`) bajo formato estándar `AGENTS.md v1.1.0`. |
| `v1.1.0` | 2026-12-30 | Completado | Sprint 2 cerrado al 100% (`T-15`–`T-24`): `content-packs` (10 cápsulas), `apps/web` SolidJS (`14.78 kB gzip`), `16/16` tests TDD y `tsc` en verde. |
| `v1.1.1` | 2026-12-31 | Completado | Homologación V&V (`validate-pm-docs.py`): agregados commits SHA de cierre (`de22378`) y referencia a `AGENTS.md v1.2.0`. |
