# AGENTS.md — Guía de Contexto y Gobierno para Agentes (APP-Mecanografia)

**Proyecto:** `APP-Mecanografia` · **Versión:** `v1.0.0` · **Baseline Arquitectura:** `arch-v1.0.0`  
**Propósito:** Punto de entrada rápido para LLMs y desarrolladores. Lee este archivo + `docs/manifest.json` + el sprint activo antes de modificar código.

---

## 1. Mapa Rápido de Lectura (3 segundos de contexto)
1. **Índice completo (docs y diagramas):** `docs/manifest.json`
2. **Plan Maestro (50 tareas `T-01`..`T-50`):** `docs/pm/plan-desarrollo-sprints.md`
3. **Sprint activo:** `docs/pm/sprint-01.md`
4. **Fuente Contract-First (ley vertical):** `contracts/sql/001_init.sql`, `contracts/openapi/v1.yaml`, `contracts/schemas/session-dto.schema.json`
5. **Inventario de variables y endpoints:** `docs/arquitectura/inventario-variables-contratos.md`
6. **Decisiones (ADRs Google Cloud):** `docs/arquitectura/adr/ADR-0001` .. `ADR-0006`
7. **SLOs y NFRs (Google SRE):** `docs/arquitectura/nfrs-slos.md`

---

## 2. Reglas Inviolables de Gobierno (Google Cloud + SWEBOK + Contract-First)
1. **Contract-First (`ADR-0006`):** Ningún módulo (`apps/web`, `packages/*`, `services/*`) puede inventar columnas, endpoints o DTOs que no existan primero en `contracts/`.
2. **Núcleo Hexagonal Puro (`ADR-0001`):** `packages/typing-engine` y `packages/keyboard-layouts` tienen **0 imports del DOM (`window`, `document`, `fetch`)**. Toda dependencia externa entra por puertos (`ClockPort`, `TelemetrySinkPort`, `KeyboardLayoutPort`).
3. **Presupuesto de Latencia (`NFR-01`):** El loop de tecla (`keydown → paint`) corre 100% *local-first* en **`< 16 ms` P99** (SolidJS mutación granular + `translate3d`, cero red en el loop).
4. **Estándares de Teclado y Texto:** Separar `KeyboardEvent.code` (físico **ANSI / ISO `IntlBackslash` / JIS**) de `KeyboardEvent.key` normalizado a **Unicode NFC** o **ASCII (32–126)**.
5. **Integridad y ACID (`ADR-0004`, `ADR-0005`):**
   * En `merge-guest`: `UPSERT keyboard_profiles` antes de `INSERT typing_sessions ON CONFLICT (session_id) DO NOTHING`.
   * En certificación: consumo atómico SQL de `challenge_id` (`409 Conflict` si ya usado/expirado) + validación IKI síncrona `< 50 ms` en `api-go` + firma Ed25519.
6. **ADRs Inmutables (Google Cloud):** Nunca borrar ni reescribir decisiones históricas; para cambiar una decisión, crear un nuevo ADR y marcar el anterior como `Superseded`.
7. **Living Documentation:** Tras cualquier cambio en `contracts/sql/001_init.sql` o `docs/`, ejecutar:
   ```powershell
   python scripts/sync-architecture.py --sync --bump
   python scripts/sync-architecture.py --check
   python scripts/docs-server.py --generate-manifest
   ```

---

## 3. Estándar de Sprints, Jerarquía y Etiquetas (Scrum + Kanban)
* **Jerarquía de 4 niveles:** Épica → Historia (*Vertical Slice*) → Subtarea (`T-01`..`T-50`) → Microtarea (Checklist DoD).
* **Taxonomía oficial:** `[scaffold/chore]` · `[contract]` · `[feat:core]` · `[feat:ui]` · `[test]` · `[audit/validate]` · `[docs]`.
* **Regla Scrum (*Vertical Slicing*):** Toda tarea `[feat:*]` se entrega junto con su `[test]` / *smoke test* en verde; nunca se dejan pruebas para otro sprint.
* **Límite Kanban:** WIP máximo **2 tareas** en curso simultáneamente (`Backlog → Ready → In Progress → Review/CI → Done`).
* **Progresividad:** Respetar la columna `Dep.` en `docs/pm/plan-desarrollo-sprints.md`; no iniciar una tarea si su dependencia previa no está en `✅ Hecho`.

---

## 4. Metadatos Obligatorios en Código y Docs
* **Archivos `.md`:** Encabezado estándar (`Proyecto`, `Versión` SemVer, `Estado`, `Autores`, `Última actualización`) + `## Historial de Cambios`. Diagramas `flowchart` usan el estándar ELK ortogonal de `docs/arquitectura/estandar-diagramas.md`.
* **Paquetes (`packages/*/package.json`, `apps/*/package.json`):** Incluir bloque ligero `"x-architecture": { "layer", "adrs", "contracts" }`.
* **Puertos y Contratos (`src/ports.ts`, `src/types.ts`):** Incluir punteros JSDoc `@adr`, `@contract` y `@nfr` en el encabezado.

---

## 5. Comandos de Verificación Local
```powershell
python scripts/docs-server.py --port 8080          # Hub + Visor ELK + Inventario + Lector
python scripts/sync-architecture.py --check        # Verifica sincronía SQL <-> ERD
npm test                                           # Ejecuta suite TDD de packages/*
```
