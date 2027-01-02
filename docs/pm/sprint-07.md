# Plan de Sprint 7 (Fase 3 — V2) — Modo Arcade WordTris/CodeTris (Canvas 2D), Core Rust/WASM y Desktop Tauri

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v2.0.0`  
**Estado:** `Completado`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-31`  
**Plan Maestro:** [plan-desarrollo-sprints.md](./plan-desarrollo-sprints.md) (`T-45`–`T-48`)  
**Guía de Agentes:** [AGENTS.md](../../AGENTS.md) (`v1.2.1`)  
**Referencias:** [ADR-0001](../arquitectura/adr/ADR-0001-typing-engine-local-first-hexagonal.md) · [ADR-0002](../arquitectura/adr/ADR-0002-frontend-solidjs-granular-render.md) · [estandar-ui-ux.md](../arquitectura/estandar-ui-ux.md)  
**Fase:** Fase 3 (V2 — 🟠 `v2.0.0`: Arcade adaptativo SRS + Rust/WASM + Desktop Tauri)  
**Duración estimada:** `4 – 6 semanas`

---

## 1. Objetivo del Sprint
Iniciar la **Fase 3 (V2)** elevando retención, gamificación y portabilidad del núcleo hexagonal:
1. **Modo Arcade WordTris / CodeTris (Canvas 2D a 60 FPS):** bloques descendentes con targeting automático, mecánica **SRS** e inyección adaptativa de `weak_key_profiles` (`T-45`).
2. **Núcleo Rust → WebAssembly (`wasm-bindgen`):** portar el core puro detrás de `SessionControllerPort` (`T-46`) y probar paridad 100% contra la suite TDD de 9 casos borde (`T-47`).
3. **Desktop Companion (Tauri + WASM):** empaquetado multiplataforma ligero (`T-48`).

---

## 2. Tablero de Tareas del Sprint 7

| # | IDs Plan Maestro | Etiqueta | Bloque | Tareas concretas | Estado | Criterio de Aceptación (*Definition of Done*) |
| :-: | :---: | :--- | :--- | :--- | :---: | :--- |
| **7.1** | `T-45` | `[feat:ui]` `[test]` | **Modo Arcade WordTris / CodeTris (Canvas 2D + SRS + Weak Keys)** | Implementar motor puro `ArcadeEngine` (dual `wordtris`/`codetris`, targeting, partículas, cola SRS e inyección de `weak_key_profiles`), vista `ArcadeView.tsx` HiDPI 60 FPS, High Score en `localStorage` y tests Vitest. | ✅ Hecho | `37/37` Vitest (`3/3` `arcade-engine.test.ts`), `tsc --noEmit`, `vite build` (`44.33 kB` gzip) y Docker `web` en verde (`0b90610`). |
| **7.1b** | `FEAT-45.1` | `[feat:core]` `[feat:ui]` `[test]` | **Dificultad Adaptativa por Nivel de Usuario (Tier 1–5) + Generador Combinatorio** | Calcular automáticamente el Tier (`1..5`) desde WPM promedio, sesiones y tracks completados (`computeUserArcadeTier`), estratificar vocabularios WordTris/CodeTris por Tier, sintetizar drills combinatorios de bigramas débiles (`buildCombinatorialDrill`) y exponer selector `Auto / Tier 1..5` en `ArcadeView.tsx`. | ✅ Hecho | `38/38` Vitest (`4/4` `arcade-engine.test.ts` con fixtures de Tier 1–5 y drill combinatorio), `vite build` (`45.82 kB` gzip) y Docker `web` en verde (`54b99b0`). |
| **7.2** | `T-46` | `[feat:core]` | **Port del Núcleo Hexagonal a Rust → WebAssembly (`wasm-bindgen`)** | Crear crate `packages/typing-engine-wasm` en Rust implementando `SessionControllerPort` (Unicode NFC, `Dead` keys, `Backspace`, `ikiMs`, `avancePct`) compilado a `.wasm`. | ✅ Hecho | `cargo test` (`3/3` PASS), `.wasm` (`319 KB`) compilado en Docker `rust:1.83-slim` + `WasmSessionControllerAdapter` (`tsc --noEmit` 5/5) (`febad21`). |
| **7.3** | `T-47` | `[test]` `[audit/validate]` | **Paridad 100% Suite TDD (9 casos borde) en Rust/WASM** | Ejecutar la misma matriz TDD de 9 casos borde contra el módulo WASM + benchmark de latencia `< 16 ms` (`NFR-01`). | ✅ Hecho | `10/10` tests lockstep (`wasm-parity.test.ts` en `52 ms`: 9 casos borde + `BUG-005`/`BUG-010` + 500 pulsaciones P99 `< 16 ms`, `49/49` Vitest) (`33b5774`). |
| **7.4** | `T-48` | `[scaffold/chore]` `[feat:ui]` | **Empaquetado Desktop Companion (Tauri + WASM)** | Configurar `apps/desktop-tauri` envolviendo `apps/web` + WASM para Windows/macOS/Linux con persistencia offline. | ✅ Hecho | `tauri.conf.json` v2 + `DesktopEngineBridge` sobre `typing-engine-wasm` `rlib` + `cargo test` (`1/1` PASS en Docker) + `49/49` Vitest + tag `v2.0.0` (`68bdea7`). |

---

## 3. Evidencia de Verificación y Cierre
* **`T-45` verificada en vivo (en progreso Sprint 7, commit `0b90610`):**
  * `npm run typecheck && npm test` → **37/37 PASS** (`9/9` suites Vitest, incluyendo `apps/web/tests/arcade-engine.test.ts`: targeting + combo, inyección `weak_key_profiles` y cola `SRS`).
  * `docker compose up -d --build web` → `vite build` **`44.33 kB` gzip** (`5.30 kB` CSS gzip) servido en `http://localhost:3000/` (pestaña **Competencia**).
* **`FEAT-45.1` verificada en vivo (en progreso Sprint 7, commit `54b99b0`):**
  * `npm run typecheck && npm test` → **38/38 PASS** (`4/4` en `arcade-engine.test.ts`: fixtures de `computeUserArcadeTier` Tiers `1..5` + síntesis combinatoria `buildCombinatorialDrill`).
  * `docker compose up -d --build web` → `vite build` **`45.82 kB` gzip** con selector `Auto (mi nivel) / Tier 1..5` en `ArcadeView.tsx`.
* **`T-46` verificada en vivo (en progreso Sprint 7, commit `febad21`):**
  * `docker build -f packages/typing-engine-wasm/Dockerfile.build` (`rust:1.83-slim` + `wasm32-unknown-unknown` + `wasm-bindgen-cli 0.2.99`) + `cargo test` → **3/3 PASS** (`0.00s`).
  * `cargo build --target wasm32-unknown-unknown --release` + `wasm-bindgen` (`--target nodejs` y `--target web`) → `typing_engine_wasm_bg.wasm` (**`319 KB`** raw).
  * `npm run typecheck` → **5/5 workspaces PASS** (incluyendo `@app-mecanografia/typing-engine-wasm` implementando `SessionControllerPort`).
* **`T-47` verificada en vivo (en progreso Sprint 7, commit `33b5774`):**
  * `npm run typecheck && npm test` → **49/49 PASS** (`10/10` suites Vitest), incluyendo [wasm-parity.test.ts](../../packages/typing-engine-wasm/tests/wasm-parity.test.ts) (`10/10` PASS en **`52 ms`**): arnés *lockstep* ejecutando los 9 casos borde + `BUG-005` + `BUG-010` sobre TS y Rust/WASM simultáneamente con paridad bit-a-bit + benchmark de 500 pulsaciones a 120 WPM con P99 `< 16 ms` (`NFR-01`).
* **`T-48` verificada en vivo (cierre Sprint 7 y Fase 3 `v2.0.0`, commit `68bdea7`):**
  * `docker run ... app-mecanografia-rust-wasm sh -c "cargo test && cargo run"` en `apps/desktop-tauri/src-tauri` → **1/1 PASS** (`test_desktop_bridge_runs_full_offline_session_with_shared_rust_core`, `0.00s`) + health JSON `version: "2.0.0", engine: "rust-hexagonal-core (rlib)", offlineReady: true`.
  * `tauri.conf.json` validado (`dev.appmecanografia.desktop 2.0.0`, `frontendDist: "../../web/dist"`, targets `nsis`/`msi`/`dmg`/`appimage`/`deb`).
  * `npm run typecheck && npm test` → **5/5 workspaces** + **49/49 Vitest PASS** (`10/10` archivos).
* **Commits de cierre:** `0b90610` (`T-45`), `54b99b0` (`FEAT-45.1`), `febad21` (`T-46`), `33b5774` (`T-47`), `68bdea7` (`T-48` + release **`v2.0.0`**).

---

## 4. Matriz de Ejecución Agéntica (Playbook Antigravity — Estándar Fase 2+)

| ID | Disciplina | Comando Antigravity | Requiere Skill / Plugin | Ganancia / Desempeño esperado | Verificación clave (V&V) |
| :-: | :--- | :---: | :--- | :--- | :--- |
| **`T-45`** | Frontend + Game Loop (Canvas 2D) | **`/boost`** | `Ninguno` *(Canvas 2D HiDPI + SolidJS + Vitest)* | Separa motor puro `ArcadeEngine` (testeable sin DOM) del render `rAF` a 60 FPS inyectando `weak_key_profiles` y SRS. | `37/37` Vitest + `tsc --noEmit` + bundle `< 150 kB` gzip en Docker `web`. |
| **`T-46`** | Systems Engineering (Rust/WASM) | **`/plan`** + **`/boost`** | `Ninguno` *(Cargo + `wasm-bindgen`)* | Garantiza portabilidad `ADR-0001` y rendimiento determinista detrás de `SessionControllerPort`. | `cargo test` + `wasm-pack build` limpio sin dependencias DOM. |
| **`T-47`** | QA / Verification & Validation | **`/boost`** | `Ninguno` *(Vitest + WASM)* | Demuestra paridad 100% entre core TS y core Rust/WASM en los 9 casos borde. | `9/9` casos borde TDD en verde sobre ambos motores. |
| **`T-48`** | Desktop / Packaging (Tauri) | **`/plan`** | `Ninguno` *(Tauri CLI)* | Empaqueta la SPA + WASM en binario ligero multiplataforma. | Build Tauri verificado + `docs-server.py --check-drift --ci` en verde. |

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-31 | En progreso | Apertura del Sprint 7 (Fase 3 `T-45`–`T-48`) y cierre de **`T-45`** (`✅ Hecho`, `0b90610`): Modo Arcade WordTris/CodeTris Canvas 2D con SRS e inyección de `weak_key_profiles`. |
| `v1.1.0` | 2026-12-31 | En progreso | Registrada y completada **`FEAT-45.1`** (`✅ Hecho`, `54b99b0`): cálculo adaptativo de nivel de usuario (`Tier 1..5`), inventarios estratificados por Tier, generador combinatorio de bigramas débiles y selector `Auto / Tier 1..5` en `ArcadeView.tsx`. |
| `v1.2.0` | 2026-12-31 | En progreso | **`T-46` completada (`✅ Hecho`, `febad21`):** crate Rust puro `packages/typing-engine-wasm` (`cdylib`+`rlib`), `cargo test` (`3/3`), binario `.wasm` (`319 KB`) compilado en Docker y `WasmSessionControllerAdapter` detrás de `SessionControllerPort`. |
| `v1.3.0` | 2027-01-01 | En progreso | **`T-47` completada (`✅ Hecho`, `33b5774`):** suite *lockstep* de paridad 100% TS vs Rust/WASM (`10/10` PASS en `52 ms`, 9 casos borde + `BUG-005`/`BUG-010` + benchmark 500 pulsaciones P99 `< 16 ms`, `49/49` Vitest). |
| `v2.0.0` | 2027-01-01 | Completado | **Sprint 7 y Fase 3 cerrados al 100% (`T-45`–`T-48` + `FEAT-45.1` ✅, tag `v2.0.0`):** `apps/desktop-tauri` (Tauri v2 + `DesktopEngineBridge` reutilizando `typing-engine-wasm` `rlib`, `cargo test` PASS en Docker, `49/49` Vitest, `10/10` módulos cubiertos — `68bdea7`). |
