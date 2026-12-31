# ADR-0001: Motor de Mecanografía Local-First con Arquitectura Hexagonal (TS FSM → Rust/WASM)

* **Proyecto:** `APP-Mecanografia`
* **Status:** `Accepted`
* **Version:** `v1.0.5`
* **Authors:** `Roberto_Garcia / Equipo Arquitectura`
* **Date:** `2026-12-31`

## Context
En aplicaciones de mecanografía, cualquier retraso perceptible entre la pulsación de una tecla y la actualización visual del *caret* rompe la memoria muscular y genera quejas de *input lag* y "efecto ráfaga" (*burst*). Además, las plataformas tradicionales asumen teclados físicos US-ANSI e inglés ASCII, rompiendo acentos, `ñ`, teclas muertas (*dead keys*) y distribuciones ISO/JIS.

## Requirements
* **Functional:** Validar teclas en tiempo real con soporte nativo para estándares físicos (**ANSI, ISO, JIS**), codificación **ASCII (32–126)** y **Unicode UTF-8 (NFC)**, teclas muertas, `Backspace` / `Ctrl+Backspace`, `Enter`, delimitadores de código/JSON, políticas de error (`flow | strict | diacritic-tolerant`), avance en vivo (`avancePct`), captura `ikiMs` y protección antifraude local (`paste` guard / `IntegrityEvaluator`).
* **Non-Functional:** Latencia de respuesta `keydown → paint` `< 16 ms` P99 (`NFR-01`), funcionamiento 100% *offline-first* (`NFR-05`) y portabilidad futura hacia aplicación de escritorio (Tauri) y modos arcade (Canvas/WebGL).
* **Constraints:** Equipo inicial de 1–2 ingenieros; se requiere iteración rápida en Fase 1 sin hipotecar el rendimiento ni la portabilidad de Fase 3.

## Considered Options
1. **Lógica de validación acoplada al framework UI (React/DOM):**
   * *Pros:* Arranque muy rápido para un prototipo desechable.
   * *Cons:* Imposible de testear sin DOM, propenso a re-renderizados lentos y no portable a Rust/WASM ni Tauri.
2. **Rust compilado a WebAssembly (WASM) desde el Día 1:**
   * *Pros:* Rendimiento nativo desde el inicio y portabilidad inmediata.
   * *Cons:* Mayor fricción de setup/debugging en el MVP y curva inicial más lenta para iterar reglas de negocio.
3. **Arquitectura Hexagonal en TypeScript puro (FSM sin dependencias DOM) con contratos listos para compilar a Rust/WASM en Fase 3:**
   * *Pros:* 0 dependencias del navegador, TDD en milisegundos, latencia `< 1 ms` en lógica JS moderna y migración transparente a Rust/WASM detrás de `SessionControllerPort`.
   * *Cons:* Disciplina estricta para mantener los DTOs planos y no filtrar tipos del DOM hacia `packages/typing-engine`.

## Decision
Adoptamos la **Opción 3**: construir `packages/typing-engine` y `packages/keyboard-layouts` como un **núcleo hexagonal puro en TypeScript estricto** (*local-first*, 0 DOM, 0 red) bajo los contratos definidos en `core-hexagonal-c4.md` (`v1.0.1`), `contracts/schemas/session-dto.schema.json` (`ADR-0006`) y `ADR-0005` (`ikiMs` + `IntegrityEvaluator`), con separación explícita entre `KeyboardEvent.code` (físico) y `KeyboardEvent.key` normalizado a **Unicode NFC / ASCII**, y migración planificada del core a **Rust/WASM** en Fase 3.

### Rationale
Cumple el presupuesto `< 16 ms` (`NFR-01`) desde el primer sprint, permite pruebas unitarias deterministas (inyectando `ClockPort`), resuelve el diferenciador técnico de teclados **ANSI/ISO/JIS** y minimiza el *time-to-market* del MVP sin crear deuda arquitectónica.

## Consequences
* **Positive:** 100% de cobertura TDD en los 9 casos borde (*dead keys*, `IntlBackslash`, NFC, `Backspace`, `Enter`, `paste`), funcionamiento *offline* total y portabilidad garantizada.
* **Negative / Trade-offs:** Requiere mantener adaptadores explícitos (`DomInputAdapter`, `SolidBoardPresenter`, `BrowserClockAdapter`, `IndexedDbStorageAdapter` y `HttpSyncAdapter` con idempotencia y *exponential backoff + jitter*) y pruebas de contrato estrictas.

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Accepted | Decisión inicial del núcleo hexagonal TS FSM → Rust/WASM. |
| `v1.0.1` | 2026-12-30 | Accepted | Sincronizado con `contracts/schemas/session-dto.schema.json`, `ADR-0005`, `avancePct`, `ikiMs`, políticas de error y lista completa de adaptadores (`core-hexagonal-c4.md v1.0.1`). |
| `v1.0.2` | 2026-12-31 | Accepted | Verificada pureza hexagonal (0 imports DOM) tras cierre de `BUG-003` (`15.0u`), `BUG-005` (`everErrored`), `BUG-008` (`Numpad*`) y `BUG-010` (`netWpm`/`cpm` sobre aciertos en `strict`). |
| `v1.0.3` | 2026-12-31 | Accepted | Incorporado módulo puro `ghost.ts` (`O(log N)` sampler, 0 imports DOM) en `packages/typing-engine` (`T-41`, `f1f39c2`). |
| `v1.0.4` | 2026-12-31 | Accepted | Agregado evaluador puro `evaluateGhostOutcome` (4 estados del Ghost Hook `UX-09`, 0 imports DOM, `32/32` Vitest). |
| `v1.0.5` | 2026-12-31 | Accepted | Materializado el port a **Rust → WebAssembly (`wasm-bindgen`)** en `packages/typing-engine-wasm` (`T-46`, `febad21`, `319 KB` `.wasm`, `0` DOM) detrás de `SessionControllerPort`. |
