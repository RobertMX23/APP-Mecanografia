# Plan Maestro de Desarrollo por Sprints (Formato Estandarizado Scrum + Kanban + Contract-First)

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.0.0`  
**Estado:** `Baseline`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-30`  
**Propósito:** Estandarizar la estructura de **Sprints, Épicas, Historias (*Vertical Slices*), Subtareas, Microtareas (DoD)** y el agrupamiento por etiquetas técnicas tomando como base el **universo completo de 42 archivos** del repositorio (`0` archivos huérfanos).

---

## 1. Estándar de Agrupamiento y Gobierno de Tareas (Scrum + Kanban + PMBOK)

### 1.1 Jerarquía de 4 Niveles
1. **Épica (*Epic*):** Fase / Océano Azul (ej. `E1 — Núcleo Hexagonal ANSI/ISO + Unicode`).
2. **Historia / *Vertical Slice*:** Capacidad verificable de extremo a fin (ej. `H1.6 — Validar teclas, acentos y Backspace en < 16 ms`).
3. **Subtarea técnica:** Bloque de 2–6 horas etiquetado por tipo de trabajo.
4. **Microtarea (*Checklist DoD*):** Validación puntual de 15–30 min (ej. test `Dead + a → á NFC`, *smoke test* CI).

### 1.2 Taxonomía Oficial de Etiquetas
* **`[scaffold/chore]`** — Estructura del monorepo, `.gitignore`, CI/CD, configuración y tooling.
* **`[contract]`** — SQL, OpenAPI v1, JSON Schemas, puertos hexagonales y DTOs (*Contract-First*).
* **`[feat:core]`** — Lógica pura de dominio (`keyboard-layouts`, `typing-engine`, `api-go`, `analytics-py`).
* **`[feat:ui]`** — Componentes visuales SolidJS (`Landing`, `Board`, `VisualKeyboard`, `HUD`) y Canvas 2D.
* **`[test]`** — TDD unitario, pruebas de contrato, *smoke tests* y E2E (`< 16 ms P99`).
* **`[audit/validate]`** — ATAM, STRIDE, `sync-architecture.py --check`, SLOs y revisión de ADRs.
* **`[docs]`** — ADRs, diagramas ELK, inventarios y *Living Documentation*.

### 1.3 Reglas Operativas (Kanban + Definition of Done)
* **Flujo de columnas:** `Backlog` → `Ready (Contrato listo)` → `In Progress (WIP máx. 2)` → `Review / CI` → `Done (Merged en main)`.
* **Regla Scrum (*Vertical Slicing*):** Toda historia `[feat:*]` se entrega junto con su `[test]` / *smoke test* en verde; las pruebas nunca se patean a otro sprint.

---

## 2. Cuadre del Universo de Referencia (42 Archivos = 100%, 0 Huérfanos)

| Sprint / Fase Principal | Archivos asignados | % del universo | Estado |
| :--- | :---: | :---: | :---: |
| **Sprint 1** *(Scaffold, Contratos Core, CI, `keyboard-layouts`, `typing-engine`)* | **12** | 28.6% | 🟡 En progreso (`1.1–1.3` ✅) |
| **Sprint 2** *(Landing, Board `< 16 ms`, Guest `IndexedDB`, 4 Tracks)* | **6** | 14.3% | ⚪ Planificado |
| **Sprint 3** *(Backend Go, Cloud SQL, OpenAPI v1, Terraform GCP Base)* | **9** | 21.4% | ⚪ Planificado |
| **Sprint 4** *(Cierre MVP: E2E `< 16 ms`, SLOs, Deploy `dev/staging`)* | **2** | 4.8% | ⚪ Planificado |
| **Fase 2 (V1.1)** *(Analítica Python, Noticias, Ghost, Badges LinkedIn)* | **4** | 9.5% | ⚪ Planificado |
| **Transversal** *(Portal Docs Live, Estándares, Glosario e Histórico)* | **9** | 21.4% | 🟢 Activo |
| **TOTAL UNIVERSO BASELINE (`git ls-files`)** | **42 / 42** | **100.0%** | 🟢 **0 huérfanos** |

---

## 3. SPRINT 1 — Cimiento, Contratos, Motor *Code→Diagrama*, CI y Core Hexagonal (`v0.1.0`)
* **Semáforo:** 🟢 Fase 1 (MVP — Ítem #1) · **Duración estimada:** `3 – 4 semanas` · **Tablero operativo:** [sprint-01.md](./sprint-01.md)

| ID | Etiqueta | Subtarea / Vertical Slice | Estado | Archivos de Referencia (Entrada) | Salida — **Crear / Editar** | Microtareas / DoD (Validación) |
| :-: | :--- | :--- | :---: | :--- | :--- | :--- |
| **1.1** | `[scaffold/chore]` | Scaffold Monorepo `ADR-0006` + `.gitignore` | ✅ Hecho | `ADR-0006`, `analisis-exploratorio.md` | **Crear:** `.gitignore`, `README.md`, `package.json`, `tsconfig.base.json`, READMEs de módulos | Estructura creada y limpia en `main`. |
| **1.2** | `[contract]` | Contratos Ejecutables (`SQL`, `OpenAPI`, `Schema`) | ✅ Hecho | `modelo-datos-erd.md`, `inventario-variables-contratos.md`, `auditoria-atam-stress-test.md` | **Crear:** `contracts/sql/001_init.sql`, `contracts/openapi/v1.yaml`, `contracts/schemas/session-dto.schema.json` | 8 tablas SQL + BigQuery, 8 endpoints `v1.0.1` y ATAM cerrado. |
| **1.3** | `[scaffold/chore]` `[docs]` | Motor *Code → Diagrama* + Animación Visor | ✅ Hecho | `estandar-diagramas.md`, `contracts/sql/001_init.sql` | **Crear:** `scripts/sync-architecture.py` · **Editar:** `modelo-datos-erd.md`, `docs/viewer/index.html` | `--sync --bump` regenera ERD y `--check` pasa en verde. |
| **1.4** | `[scaffold/chore]` `[audit/validate]` | Pipeline CI / Quality Gates SWEBOK | 🟡 Siguiente | `cicd-despliegue-gcp.md` (`#11`), `ADR-0006`, `nfrs-slos.md` | **Crear:** `.github/workflows/ci.yml` · **Editar:** `package.json` (`typecheck`, `test`) | *Smoke test* CI: `sync-architecture.py --check` + `tsc` + `vitest` en verde. |
| **1.5** | `[contract]` `[feat:core]` `[test]` | `packages/keyboard-layouts` *(ANSI / ISO / JIS)* | ⚪ Pendiente | `ADR-0001`, `core-hexagonal-c4.md`, `inventario-variables-contratos.md` | **Crear:** `packages/keyboard-layouts/{package.json,tsconfig.json,src/*,tests/layouts.test.ts}` | Tests verdes: geometría ANSI/ISO (`IntlBackslash`)/JIS, mapas `es-LA`/`es-ES`/`en-US`/`colemak` y dedos. |
| **1.6** | `[contract]` `[feat:core]` `[test]` | `packages/typing-engine` *(Hexagonal + TDD)* | ⚪ Pendiente | `ADR-0001`, `core-hexagonal-c4.md`, `flujo-input-board-caret.md` (9 casos borde), `session-dto.schema.json` | **Crear:** `packages/typing-engine/{package.json,tsconfig.json,src/*,tests/typing-engine.test.ts}` · **Editar:** `docs/pm/sprint-01.md` | **0 imports DOM**; 9 casos borde TDD en verde con `FakeClock` (`Dead`, NFC, ASCII, `Backspace`, `Enter`, `paste`, `ikiMs`, `avancePct`). |

---

## 4. SPRINT 2 — Landing *Try-before-Login*, Board `< 16 ms`, Guest `IndexedDB` y 4 Tracks MVP (`v0.2.0`)
* **Semáforo:** 🟢 Fase 1 (MVP — Ítems #2, #3 y #4) · **Duración estimada:** `3 – 4 semanas`

| ID | Etiqueta | Subtarea / Vertical Slice | Archivos de Referencia (Entrada) | Salida — **Crear / Editar** | Microtareas / DoD (Validación) |
| :-: | :--- | :--- | :--- | :--- | :--- |
| **2.1** | `[feat:core]` `[test]` | `packages/content-packs` *(4 Tracks semilla offline)* | `analisis-exploratorio.md` (Sec. 7.4), `inventario-variables-contratos.md` | **Crear:** `packages/content-packs/src/tracks/` (`fundamentos`, `positivo`, `poesia-correos`, `codigo-c-cpp-lisp`, `ai-agents-json`) + tests | Todas las cápsulas normalizadas a NFC/ASCII y validadas con tests. |
| **2.2** | `[scaffold/chore]` `[feat:ui]` | Scaffold `apps/web` (SolidJS + Vite) y Adaptadores | `ADR-0002`, `core-hexagonal-c4.md` (`DomInputAdapter`, `BrowserClockAdapter`, `IndexedDbStorageAdapter`) | **Crear:** `apps/web/{package.json,vite.config.ts,index.html,src/adapters/*}` | *Smoke test* build SPA + persistencia local en `IndexedDB`. |
| **2.3** | `[feat:ui]` `[test]` | Landing *Try-before-Login* + Board `< 16 ms` + Teclado Visual | `user-happy-path.md` (`v1.1.0`), `flujo-input-board-caret.md`, `dataflow-progreso-usuario.md`, `nfrs-slos.md` (`NFR-01`) | **Crear:** `apps/web/src/components/` (`Landing.tsx`, `TypingBoard.tsx`, `VisualKeyboard.tsx`, `LiveHud.tsx`, `SessionSummary.tsx`) | Caret `translate3d`, resaltado sintaxis C/C++/Lisp/JSON, teclado físico ANSI/ISO y resumen inmediato sin registro. |

---

## 5. SPRINT 3 — `services/api-go`, Cloud SQL, Guest Merge ACID y Terraform GCP Base (`v0.3.0`)
* **Semáforo:** 🟢 Fase 1 (MVP) · **Duración estimada:** `2 – 3 semanas`

| ID | Etiqueta | Subtarea / Vertical Slice | Archivos de Referencia (Entrada) | Salida — **Crear / Editar** | Microtareas / DoD (Validación) |
| :-: | :--- | :--- | :--- | :--- | :--- |
| **3.1** | `[scaffold/chore]` `[contract]` | Scaffold `services/api-go` + Migraciones SQL | `ADR-0003`, `ADR-0004`, `contracts/sql/001_init.sql`, `contracts/openapi/v1.yaml` | **Crear:** `services/api-go/{go.mod,Dockerfile,cmd/server/main.go,internal/repo/postgres.go,internal/ports/telemetry.go}` | `go test ./...` + migración `001_init.sql` aplicada en PostgreSQL local. |
| **3.2** | `[feat:core]` `[test]` | Endpoints MVP (`capsules`, `merge-guest`, `sessions`, `dashboard`) | `contracts/openapi/v1.yaml` (`v1.0.1`), `auditoria-atam-stress-test.md` | **Crear:** `services/api-go/internal/handlers/{capsules,merge_guest,sessions,dashboard}.go` + tests | Transacción ACID (`UPSERT keyboard_profiles` → `INSERT typing_sessions ON CONFLICT DO NOTHING`) + idempotencia + `HttpSyncAdapter` con *exponential backoff*. |
| **3.3** | `[scaffold/chore]` `[audit/validate]` | Terraform Base GCP (`infra/gcp/`) + CI Go | `foundations-arquitectura-gcp.md`, `cicd-despliegue-gcp.md`, `nfrs-slos.md` (`NFR-09`) | **Crear:** `infra/gcp/{main.tf,variables.tf,cloud_run.tf,cloud_sql.tf,cdn_storage.tf}` · **Editar:** `.github/workflows/ci.yml` | `terraform fmt/validate`, Cloud Run `min-instances=0` y alertas de presupuesto GCP. |

---

## 6. SPRINT 4 — Cierre MVP: E2E `< 16 ms`, *Offline-First*, SLOs y Deploy `dev/staging` (`v1.0.0-mvp`)
* **Semáforo:** 🟢 Fase 1 (Cierre MVP) · **Duración estimada:** `1 – 2 semanas`

| ID | Etiqueta | Subtarea / Vertical Slice | Archivos de Referencia (Entrada) | Salida — **Crear / Editar** | Microtareas / DoD (Validación) |
| :-: | :--- | :--- | :--- | :--- | :--- |
| **4.1** | `[test]` `[audit/validate]` | Suite E2E Playwright (`< 16 ms P99` y *Offline-First*) | `nfrs-slos.md` (`NFR-01`–`NFR-05`), `auditoria-atam-stress-test.md` | **Crear:** `apps/web/e2e/{latency.spec.ts,offline-sync.spec.ts}` | Verifica P99 `< 16 ms` y sincronización tras reconexión sin duplicados. |
| **4.2** | `[scaffold/chore]` `[audit/validate]` | Deploy MVP en `dev` / `staging` + Smoke Test GCP | `cicd-despliegue-gcp.md` (`#11`), `nfrs-slos.md` (`NFR-10`) | **Editar:** `.github/workflows/ci.yml` · **Crear:** `docs/pm/release-v1.0.0-mvp.md` | Despliegue en Cloud CDN + Cloud Run, *smoke test* HTTP 200 y dashboards Cloud Monitoring. |

---

## 7. Fases Posteriores (Resumen Estructurado)

| Fase | Semáforo | Sprints estimados | Alcance clave | Referencias principales |
| :--- | :---: | :---: | :--- | :--- |
| **Fase 2 (V1.1)** | 🟡 | **Sprints 5 – 6** (`5.5–8 sem`) | `services/analytics-py` (curador diario de noticias + BigQuery bigramas), `TelemetryPublisherPort` → Pub/Sub, *Ghost* asíncrono y **Certificación LinkedIn (`Open Badges 3.0` + Ed25519 + `409 Conflict`)**. | `ADR-0003`, `ADR-0004`, `ADR-0005`, `seguridad-antifraude-iki.md`, `user-happy-path.md` |
| **Fase 3 (V2)** | 🟠 | **Sprints 7 – 8** (`7–10 sem`) | Modo Arcade adaptativo (*WordTris / CodeTris* Canvas 2D), Desktop Tauri + compilación del core a **Rust/WASM**. | `ADR-0001`, `ADR-0002`, `core-hexagonal-c4.md`, `analisis-exploratorio.md` |
| **Fase 4 (Escala)** | 🔵 | **Sprints 9+** (`7–9 sem`) | Paneles B2B/EdTech (multi-tenancy, RBAC) y expansión de idiomas. | `contexto-sistema-c4-l1.md`, `analisis-exploratorio.md` |

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Baseline | Creación del Plan Maestro Estandarizado de Sprints (Scrum + Kanban + Contract-First) cubriendo los 42 archivos del repositorio. |
