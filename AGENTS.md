# AGENTS.md — Guía de Contexto y Gobierno para Agentes (APP-Mecanografia)

**Proyecto:** `APP-Mecanografia` · **Versión:** `v1.3.1` · **Baseline Arquitectura:** `arch-v1.0.0`  
**Propósito:** Punto de entrada rápido para LLMs y desarrolladores. Lee este archivo + `docs/manifest.json` (incluye `"graph"` de relaciones) + el sprint activo antes de modificar código.

---

## 1. Mapa Rápido de Lectura (3 segundos de contexto)
1. **Índice completo + Grafo de Contexto (docs, diagramas y relaciones):** `docs/manifest.json` (`--query-context <objetivo>`)
2. **Plan Maestro (50 tareas `T-01`..`T-50`):** `docs/pm/plan-desarrollo-sprints.md`
3. **Estado actual y Registro de Bugs:** `v2.1.0 cerrada (50/50 tareas = 100%)` · **Etapa de Producto:** `Alpha Completa` (`FASE-A ✅`; siguiente gate: `Beta Cerrada` = `FASE-C`) · `docs/pm/registro-bugs-fixes.md` (`BUG-001`–`BUG-023`)
4. **Matriz de Madurez (12 Disciplinas + Roadmap Fases A–D):** `docs/arquitectura/matriz-madurez-12-disciplinas.md`
5. **Playbook, Runbook & Cookbook (`KB-001`–`KB-022`):** `docs/guias/engineering-playbook-runbook.md`
6. **Diagnóstico de Context Engine (Nivel 2–4):** `docs/arquitectura/diagnostico-context-engine.md`
7. **Fuente Contract-First (ley vertical):** `contracts/sql/001_init.sql`, `contracts/openapi/v1.yaml`, `contracts/schemas/session-dto.schema.json`
8. **Inventario de variables y endpoints:** `docs/arquitectura/inventario-variables-contratos.md`
9. **Decisiones (ADRs Google Cloud):** `docs/arquitectura/adr/ADR-0001` .. `ADR-0006`
10. **SLOs y NFRs (Google SRE):** `docs/arquitectura/nfrs-slos.md`

---

## 2. Reglas Inviolables de Gobierno (Google Cloud + SWEBOK + Contract-First)
1. **Contract-First (`ADR-0006`):** Ningún módulo (`apps/web`, `packages/*`, `services/*`) puede inventar columnas, endpoints o DTOs que no existan primero en `contracts/`.
2. **Núcleo Hexagonal Puro (`ADR-0001`):** `packages/typing-engine` y `packages/keyboard-layouts` tienen **0 imports del DOM (`window`, `document`, `fetch`)**. Toda dependencia externa entra por puertos (`ClockPort`, `TelemetrySinkPort`, `KeyboardLayoutPort`).
3. **Presupuesto de Latencia (`NFR-01`):** El loop de tecla (`keydown → paint`) corre 100% *local-first* en **`< 16 ms` P99** (SolidJS mutación granular + `translate3d`, cero red en el loop).
4. **Estándares de Teclado y Texto:** Separar `KeyboardEvent.code` (físico **ANSI / ISO `IntlBackslash` / JIS**) de `KeyboardEvent.key` normalizado a **Unicode NFC** o **ASCII (32–126)**.
5. **Estándar de APIs Google AIP-148 (`google.aip.dev/148`):** En recursos JSON/REST de `services/api-go`, usar campos estándar (`display_name` ≤ 63 chars, `title`, `create_time`, `update_time`, `expire_time`, `etag`).
6. **Integridad y ACID (`ADR-0004`, `ADR-0005`):**
   * En `merge-guest`: `UPSERT keyboard_profiles` antes de `INSERT typing_sessions ON CONFLICT (session_id) DO NOTHING`.
   * En certificación: consumo atómico SQL de `challenge_id` (`409 Conflict` si ya usado/expirado) + validación IKI síncrona `< 50 ms` en `api-go` + firma Ed25519.
7. **ADRs Inmutables (Google Cloud):** Nunca borrar ni reescribir decisiones históricas; para cambiar una decisión, crear un nuevo ADR y marcar el anterior como `Superseded`.
8. **Living Documentation:** Tras cualquier cambio en `contracts/sql/001_init.sql` o `docs/`, ejecutar:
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
* **Registro de Bugs (IEEE 1044 / SWEBOK):** Todo defecto detectado se registra con ID correlativo (`BUG-XXX`, 3 dígitos) en `docs/pm/registro-bugs-fixes.md`, evaluando impacto en `contracts/`/`ADRs` y cerrándolo solo con **test de regresión en verde** + commit SHA.
* **Plantilla Canónica de Tablas PM (verificada por `scripts/validate-pm-docs.py`):**
  * **Tablero operativo `docs/pm/sprint-*.md` (Sección 2, 7 columnas exactas):** `# | IDs Plan Maestro | Etiqueta | Bloque | Tareas concretas | Estado | Criterio de Aceptación (*Definition of Done*)`.
  * **Evidencia obligatoria `docs/pm/sprint-*.md` (Sección 3):** resultados de comandos + línea `Commits de cierre` con SHAs reales verificables en Git.
  * **Matriz de Ejecución Agéntica `docs/pm/sprint-05+.md` (Sección 4, obligatorio desde Fase 2, 6 columnas exactas):** `ID | Disciplina | Comando Antigravity | Requiere Skill / Plugin | Ganancia / Desempeño esperado | Verificación clave (V&V)` (cada `T-XX` de la Sec. 2 debe existir en la Sec. 4).
  * **Plan Maestro `docs/pm/plan-desarrollo-sprints.md` (Sec. 3–6, 7 columnas exactas):** `ID | Etiqueta | Subtarea / Vertical Slice | Estado | Archivos de Referencia (Entrada) | Salida — **Crear / Editar** | Microtareas / DoD (Validación)` + enlace al tablero `./sprint-0X.md`.
  * **Catálogo Atómico `T-01`..`T-50` (Sec. 8, 6 columnas exactas):** `ID | Etiqueta | Tarea / Subtarea | Dep. | Referencia | Estado`.

---

## 4. Metadatos Obligatorios en Código y Docs
* **Archivos `.md`:** Encabezado estándar (`Proyecto`, `Versión` SemVer, `Estado`, `Autores`, `Última actualización`) + `## Historial de Cambios`. Diagramas `flowchart` usan el estándar ELK ortogonal de `docs/arquitectura/estandar-diagramas.md`.
* **Paquetes (`packages/*/package.json`, `apps/*/package.json`):** Incluir bloque ligero `"x-architecture": { "layer", "adrs", "contracts" }`.
* **Puertos y Contratos (`src/ports.ts`, `src/types.ts`):** Incluir punteros JSDoc `@adr`, `@contract` y `@nfr` en el encabezado.

---

## 5. Formato Estándar de Tarea (*Agent-Ready Task Spec*)
Para ejecutar cualquier tarea `T-XX` con máxima precisión, usar esta ficha compacta:
* **Rol:** perfil técnico exacto (ej. *Staff TypeScript Engineer — Hexagonal Core & TDD*).
* **Dependencias:** IDs previos en `✅ Hecho`.
* **Referencias:** ADRs, NFRs, contratos (`contracts/*`) y diagramas aplicables.
* **Alcance:** archivos exactos a **Crear** / **Editar**.
* **Reglas:** Clean Code, 0 DOM en `packages/*`, `"x-architecture"`, `@adr`/`@contract`/`@nfr`, **Google AIP-148** en APIs.
* **Instrucciones + Verificación (DoD):** pasos concretos y comando verificable en verde (`npm test`, `npm run typecheck`, `sync-architecture.py --check`).

---

## 6. Comandos de Verificación Local (Entornos Aislados en el Proyecto)
> **Regla de entorno:** Todo corre dentro de la carpeta del proyecto usando `.venv\` (Python) y `node_modules\` (Node/npm), ambos ignorados en `.gitignore`.  
> **Toolchain Oficial (homologado en Docker/CI):** `Node 22` · `Python 3.13` · `Go 1.27` · `Rust 1.83.0` (`wasm-bindgen 0.2.99`) · `PostgreSQL 16` · `Terraform 1.10.0`.

```powershell
.\.venv\Scripts\python.exe scripts/docs-server.py --port 8080             # Hub + Visor ELK + Inventario + /api/context-graph
.\.venv\Scripts\python.exe scripts/docs-server.py --check-drift --ci      # 16 reglas (11 Git + 5 Fitness Functions semánticas)
.\.venv\Scripts\python.exe scripts/docs-server.py --query-context ADR-0001 # Consulta dirigida al grafo de contexto (Nivel 2)
.\.venv\Scripts\python.exe scripts/sync-architecture.py --check           # Verifica sincronía SQL <-> ERD
.\.venv\Scripts\python.exe scripts/validate-pm-docs.py                    # Valida esquema 7 cols, SHAs Git y coherencia PM
npm run typecheck                                                 # Verifica tipos estrictos TS
npm test                                                          # Ejecuta suite TDD de packages/*
```
