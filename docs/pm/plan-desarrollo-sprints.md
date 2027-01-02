# Plan Maestro de Desarrollo por Sprints (Formato Estandarizado Scrum + Kanban + Contract-First)

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v2.0.1`  
**Estado:** `Baseline`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2027-01-02`  
**Etapa de Producto:** `Alpha Completa (Feature-Complete)` · **Siguiente gate:** `Beta Cerrada` (`Fases A + C` en [matriz-madurez-12-disciplinas.md](../arquitectura/matriz-madurez-12-disciplinas.md))  
**Guía de Agentes:** [AGENTS.md](../../AGENTS.md) (`v1.3.1`)  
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
| **Sprint 1** *(Scaffold, Contratos Core, CI, `keyboard-layouts`, `typing-engine`)* | **12** | 28.6% | ✅ Completado (`14/14` tareas) |
| **Sprint 2** *(Landing, Board `< 16 ms`, Guest `IndexedDB`, 4 Tracks)* | **6** | 14.3% | ✅ Completado (`10/10` tareas) |
| **Sprint 3** *(Backend Go, Cloud SQL, OpenAPI v1, Terraform GCP Base)* | **9** | 21.4% | ✅ Completado (`8/8` tareas) |
| **Sprint 4** *(Cierre MVP: E2E `< 16 ms`, SLOs, Deploy `dev/staging`)* | **2** | 4.8% | ✅ Completado (`5/5` tareas — `v1.0.0-mvp`) |
| **Fase 2 (V1.1)** *(Analítica Python, Noticias, Ghost, Badges LinkedIn)* | **4** | 9.5% | ✅ Completado (`7/7` tareas — Sprints 5 y 6 ✅, **`v1.1.0`**) |
| **Fase 3 (V2)** *(Arcade WordTris/CodeTris, Rust/WASM, Desktop Tauri)* | **0** *(expansión)* | 0.0% | ✅ Completado (`4/4` tareas — Sprint 7 ✅, **`v2.0.0`**) |
| **Fase 4 (Escala)** *(B2B Multi-tenancy/RBAC, Track Bilingüe)* | **0** *(expansión)* | 0.0% | ✅ Completado (`2/2` tareas — Sprint 8 ✅, **`v2.1.0` · 50/50 = 100%**) |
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
| **1.4** | `[scaffold/chore]` `[audit/validate]` | Pipeline CI / Quality Gates SWEBOK | ✅ Hecho | `cicd-despliegue-gcp.md` (`#11`), `ADR-0006`, `nfrs-slos.md` | **Crear:** `.github/workflows/ci.yml` · **Editar:** `package.json` (`typecheck`, `test`) | *Smoke test* CI: `sync-architecture.py --check` + `tsc` + `vitest` en verde. |
| **1.5** | `[contract]` `[feat:core]` `[test]` | `packages/keyboard-layouts` *(ANSI / ISO / JIS)* | ✅ Hecho | `ADR-0001`, `core-hexagonal-c4.md`, `inventario-variables-contratos.md` | **Crear:** `packages/keyboard-layouts/{package.json,tsconfig.json,src/*,tests/layouts.test.ts}` | Tests verdes: geometría ANSI/ISO (`IntlBackslash`)/JIS, mapas `es-LA`/`es-ES`/`en-US`/`colemak` y dedos. |
| **1.6** | `[contract]` `[feat:core]` `[test]` | `packages/typing-engine` *(Hexagonal + TDD)* | ✅ Hecho | `ADR-0001`, `core-hexagonal-c4.md`, `flujo-input-board-caret.md` (9 casos borde), `session-dto.schema.json` | **Crear:** `packages/typing-engine/{package.json,tsconfig.json,src/*,tests/typing-engine.test.ts}` · **Editar:** `docs/pm/sprint-01.md` | **0 imports DOM**; 9 casos borde TDD en verde con `FakeClock` (`Dead`, NFC, ASCII, `Backspace`, `Enter`, `paste`, `ikiMs`, `avancePct`). |

---

## 4. SPRINT 2 — Landing *Try-before-Login*, Board `< 16 ms`, Guest `IndexedDB` y 4 Tracks MVP (`v0.2.0`)
* **Semáforo:** 🟢 Fase 1 (MVP — Ítems #2, #3 y #4) · **Duración estimada:** `3 – 4 semanas` · **Tablero operativo:** [sprint-02.md](./sprint-02.md) · **Sprint UX/UI derivado:** [sprint-02.5-ux-ui.md](./sprint-02.5-ux-ui.md) (`v1.3.0`, Completado)

| ID | Etiqueta | Subtarea / Vertical Slice | Estado | Archivos de Referencia (Entrada) | Salida — **Crear / Editar** | Microtareas / DoD (Validación) |
| :-: | :--- | :--- | :---: | :--- | :--- | :--- |
| **2.1** | `[feat:core]` `[test]` | `packages/content-packs` *(4 Tracks semilla offline)* | ✅ Hecho | `analisis-exploratorio.md` (Sec. 7.4), `inventario-variables-contratos.md` | **Crear:** `packages/content-packs/src/tracks/` (`fundamentos`, `positivo`, `poesia-correos`, `codigo-c-cpp-lisp`, `ai-agents-json`) + tests | Todas las cápsulas normalizadas a NFC/ASCII y validadas con tests (`4/4`). |
| **2.2** | `[scaffold/chore]` `[feat:core]` | Scaffold `apps/web` (SolidJS + Vite) y Adaptadores | ✅ Hecho | `ADR-0002`, `core-hexagonal-c4.md` (`DomInputAdapter`, `BrowserClockAdapter`, `IndexedDbStorageAdapter`) | **Crear:** `apps/web/{package.json,vite.config.ts,index.html,src/adapters/*}` | *Smoke test* build SPA + persistencia local en `IndexedDB`. |
| **2.3** | `[feat:ui]` | Board `< 16 ms` + Teclado Visual ANSI/ISO/JIS | ✅ Hecho | `flujo-input-board-caret.md`, `nfrs-slos.md` (`NFR-01`) | **Crear:** `apps/web/src/components/{TypingBoard.tsx,VisualKeyboard.tsx}` | Caret `translate3d`, resaltado de sintaxis y tecla ISO `IntlBackslash`. |
| **2.4** | `[feat:ui]` `[feat:core]` | Landing *Try-before-Login* + HUD + Guest `IndexedDB` | ✅ Hecho | `user-happy-path.md` (`v1.1.0`), `dataflow-progreso-usuario.md`, `NFR-05` | **Crear:** `apps/web/src/{App.tsx,components/LiveHud.tsx,components/SessionSummary.tsx}` | Flujo completo sin red e historial persistente en navegador. |
| **2.5** | `[test]` `[audit/validate]` | Verificación y Cierre Sprint 2 | ✅ Hecho | `NFR-01`, `NFR-02`, `.github/workflows/ci.yml` | **Editar:** `.github/workflows/ci.yml`, `docs/pm/sprint-02.md` | `16/16` tests TDD, `tsc --noEmit` y `vite build` (`14.78 kB gzip`) en verde. |

---

## 5. SPRINT 3 — `services/api-go`, Cloud SQL, Guest Merge ACID y Terraform GCP Base (`v0.3.0`)
* **Semáforo:** 🟢 Fase 1 (MVP) · **Duración estimada:** `2 – 3 semanas` · **Tablero operativo:** [sprint-03.md](./sprint-03.md)

| ID | Etiqueta | Subtarea / Vertical Slice | Estado | Archivos de Referencia (Entrada) | Salida — **Crear / Editar** | Microtareas / DoD (Validación) |
| :-: | :--- | :--- | :---: | :--- | :--- | :--- |
| **3.1** | `[scaffold/chore]` `[contract]` | Scaffold `services/api-go` + Migraciones SQL | ✅ Hecho | `ADR-0003`, `ADR-0004`, `contracts/sql/001_init.sql`, `contracts/openapi/v1.yaml` | **Crear:** `services/api-go/{go.mod,Dockerfile,cmd/server/main.go,internal/repo/*,internal/ports/*}` | `go test ./...` + migración `001_init.sql` aplicada en PostgreSQL local. |
| **3.2** | `[feat:core]` `[test]` | Endpoints MVP (`capsules`, `merge-guest`, `sessions`, `dashboard`) | ✅ Hecho | `contracts/openapi/v1.yaml` (`v1.0.1`), `auditoria-atam-stress-test.md` | **Crear:** `services/api-go/internal/httpapi/{server.go,server_test.go}`, `apps/web/src/adapters/http-sync.ts` | Transacción ACID (`UPSERT keyboard_profiles` → `ON CONFLICT DO NOTHING`) + idempotencia + `HttpSyncAdapter` con *exponential backoff*. |
| **3.3** | `[scaffold/chore]` `[audit/validate]` | Terraform Base GCP (`infra/gcp/`) + CI Go | ✅ Hecho | `foundations-arquitectura-gcp.md`, `cicd-despliegue-gcp.md`, `nfrs-slos.md` (`NFR-09`) | **Crear:** `infra/gcp/{versions.tf,variables.tf,cloud_run.tf,cloud_sql.tf,cdn_storage.tf,billing.tf,outputs.tf}` · **Editar:** `.github/workflows/ci.yml` | `terraform fmt/validate`, Cloud Run `min-instances=0` y alertas de presupuesto GCP. |

> **Sprint Adicional Completado (entre Sprint 3 y Sprint 4 — sin alterar `T-01`–`T-50`):** [sprint-03.5-catalogo-vistas.md](./sprint-03.5-catalogo-vistas.md) (`v1.3.0`, ✅ **Completado**) — Catálogo *Plug-and-Play* `.json` (`CAT-01`: 18 ejercicios = 3 × 6 tracks) y las 6 vistas de producto (`VIEW-01`–`VIEW-06`: Inicio/Hub, Práctica, Biblioteca + *Custom Mode*, Estadísticas/Dashboard, Medallas y Competencia/Arcade).

---

## 6. SPRINT 4 — Cierre MVP: E2E `< 16 ms`, *Offline-First*, SLOs y Deploy `dev/staging` (`v1.0.0-mvp`)
* **Semáforo:** 🟢 Fase 1 (Cierre MVP) · **Duración estimada:** `1 – 2 semanas` · **Tablero operativo:** [sprint-04.md](./sprint-04.md)

| ID | Etiqueta | Subtarea / Vertical Slice | Estado | Archivos de Referencia (Entrada) | Salida — **Crear / Editar** | Microtareas / DoD (Validación) |
| :-: | :--- | :--- | :---: | :--- | :--- | :--- |
| **4.1** | `[test]` `[audit/validate]` | Suite E2E Playwright (`< 16 ms P99` y *Offline-First*) | ✅ Hecho | `nfrs-slos.md` (`NFR-01`–`NFR-05`), `auditoria-atam-stress-test.md` | **Crear:** `apps/web/e2e/{latency.spec.ts,offline-sync.spec.ts}` | Verifica P99 `< 16 ms` y sincronización tras reconexión sin duplicados. |
| **4.2** | `[scaffold/chore]` `[audit/validate]` | Deploy MVP en `dev` / `staging` + Smoke Test GCP | ✅ Hecho | `cicd-despliegue-gcp.md` (`#11`), `nfrs-slos.md` (`NFR-10`) | **Crear:** `.github/workflows/deploy-gcp.yml`, `infra/gcp/monitoring.tf`, `scripts/smoke-test-staging.py`, `docs/pm/release-v1.0.0-mvp.md` | Despliegue en Cloud CDN + Cloud Run, *smoke test* HTTP 200, dashboards Cloud Monitoring y tag `v1.0.0-mvp`. |

---

## 7. Fases Posteriores (Resumen Estructurado)

| Fase | Semáforo | Sprints estimados | Alcance clave | Referencias principales |
| :--- | :---: | :---: | :--- | :--- |
| **Fase 2 (V1.1)** | 🟡 | **Sprints 5 – 6** (`5.5–8 sem`) · [sprint-05.md](./sprint-05.md) · [sprint-06.md](./sprint-06.md) | `services/analytics-py` (curador diario de noticias + BigQuery bigramas), `TelemetryPublisherPort` → Pub/Sub, *Ghost* asíncrono y **Certificación LinkedIn (`Open Badges 3.0` + Ed25519 + `409 Conflict`)**. | `ADR-0003`, `ADR-0004`, `ADR-0005`, `seguridad-antifraude-iki.md`, `user-happy-path.md` |
| **Fase 3 (V2)** | 🟠 | **Sprints 7 – 8** (`7–10 sem`) · [sprint-07.md](./sprint-07.md) | Modo Arcade adaptativo (*WordTris / CodeTris* Canvas 2D), Desktop Tauri + compilación del core a **Rust/WASM**. | `ADR-0001`, `ADR-0002`, `core-hexagonal-c4.md`, `analisis-exploratorio.md` |
| **Fase 4 (Escala)** | 🔵 | **Sprints 8+** (`2–3 sem`) · [sprint-08.md](./sprint-08.md) | Paneles B2B/EdTech (multi-tenancy, RBAC) y expansión de idiomas. | `contexto-sistema-c4-l1.md`, `analisis-exploratorio.md` |

## 8. Catálogo Maestro Correlacionado de 50 Tareas (`T-01` a `T-50`)

> Cada tarea tiene ID único consecutivo, etiqueta estándar, dependencia previa (`Dep.`) para garantizar continuidad progresiva y referencia directa a su ADR/Contrato/Diagrama.

### Sprint 1 — Cimiento, Contratos, CI y Core Hexagonal (`T-01` a `T-14` · 🟢 Fase 1)

| ID | Etiqueta | Tarea / Subtarea | Dep. | Referencia | Estado |
| :-: | :--- | :--- | :---: | :--- | :---: |
| `T-01` | `[scaffold/chore]` | Crear `.gitignore` (incl. `.devtools/`, `.docs-cache/`, `tmp-diagrams/`) | — | `ADR-0006` | ✅ Hecho |
| `T-02` | `[scaffold/chore]` | Crear `README.md`, `package.json` workspaces y `tsconfig.base.json` | `T-01` | `ADR-0006` | ✅ Hecho |
| `T-03` | `[scaffold/chore]` | Crear estructura base de carpetas (`contracts/`, `packages/`, `apps/`, `services/`, `infra/`) | `T-02` | `ADR-0006` | ✅ Hecho |
| `T-04` | `[contract]` | Crear `contracts/sql/001_init.sql` (8 tablas Cloud SQL + reglas ACID/idempotencia) | `T-03` | `ADR-0004`, `#9 ERD` | ✅ Hecho |
| `T-05` | `[contract]` | Crear `contracts/openapi/v1.yaml` (8 endpoints `v1.0.1`) y `session-dto.schema.json` | `T-04` | `ADR-0003`, `ADR-0005` | ✅ Hecho |
| `T-06` | `[scaffold/chore]` `[docs]` | Crear motor `scripts/sync-architecture.py` (SQL → ERD + SemVer) + `AGENTS.md` | `T-04` | `estandar-diagramas.md` | ✅ Hecho |
| `T-07` | `[scaffold/chore]` `[audit/validate]` | Crear `.github/workflows/ci.yml` (`sync-architecture.py --check`, `tsc`, `vitest`) | `T-06` | `#11 CI/CD`, `ADR-0006` | ✅ Hecho |
| `T-08` | `[contract]` | Definir tipos y `KeyboardLayoutPort` en `packages/keyboard-layouts` (+ `x-architecture`) | `T-05` | `#10b Interfaces`, `ADR-0001` | ✅ Hecho |
| `T-09` | `[feat:core]` | Implementar geometrías físicas **ANSI**, **ISO (`IntlBackslash`)** y **JIS** + mapa de dedos | `T-08` | `ADR-0001`, `#3 Flujo` | ✅ Hecho |
| `T-10` | `[feat:core]` `[test]` | Implementar layouts lógicos (`es-LA`, `es-ES`, `en-US`, `colemak`) + suite TDD `layouts.test.ts` | `T-09` | `ADR-0001` | ✅ Hecho |
| `T-11` | `[contract]` | Definir `SessionControllerPort`, `ClockPort`, `TelemetrySinkPort` y DTOs en `packages/typing-engine` | `T-05` | `#10a/#10b`, `session-dto.schema.json` | ✅ Hecho |
| `T-12` | `[feat:core]` | Implementar `GraphemeValidator` (ASCII 32–126 + Unicode NFC + *dead keys* + `Enter`) | `T-11` | `#3 Flujo`, `ADR-0001` | ✅ Hecho |
| `T-13` | `[feat:core]` | Implementar `SessionStateMachine`, `MetricsCalculator` (WPM/`avancePct`/`ikiMs`) e `IntegrityEvaluator` (`paste` guard) | `T-12` | `#5 Estados`, `#12 STRIDE`, `#13 Dataflow` | ✅ Hecho |
| `T-14` | `[test]` `[audit/validate]` | Suite TDD `typing-engine.test.ts` (9 casos borde con `FakeClock`) + cierre `docs/pm/sprint-01.md` | `T-13` | `#3 Matriz TDD`, `NFR-01` | ✅ Hecho |

### Sprint 2 — `content-packs`, Landing *Try-before-Login* y Board `< 16 ms` (`T-15` a `T-24` · 🟢 Fase 1)

| ID | Etiqueta | Tarea / Subtarea | Dep. | Referencia | Estado |
| :-: | :--- | :--- | :---: | :--- | :---: |
| `T-15` | `[feat:core]` `[test]` | Implementar `packages/content-packs`: Track Progresivo (`jjj/kkk` → frases positivas, poesía, correos) + tests NFC | `T-12` | `analisis-exploratorio.md` (Sec. 7.4) | ✅ Hecho |
| `T-16` | `[feat:core]` `[test]` | Implementar `packages/content-packs`: Track Código (**C, C++, Lisp**) y **AI-Era (JSON/Scripts/Prompts)** + tests ASCII | `T-15` | `analisis-exploratorio.md` (Océanos #3 y #4) | ✅ Hecho |
| `T-17` | `[scaffold/chore]` | Scaffold `apps/web` (Vite + TypeScript + SolidJS + `x-architecture`) + *smoke test* build | `T-14` | `ADR-0002`, `ADR-0006` | ✅ Hecho |
| `T-18` | `[feat:core]` | Implementar adaptadores cliente: `DomInputAdapter`, `BrowserClockAdapter` y `IndexedDbStorageAdapter` | `T-17` | `#10a Core Hexagonal`, `NFR-05` | ✅ Hecho |
| `T-19` | `[feat:ui]` | Implementar `TypingBoard.tsx` con mutación granular `O(1)`, caret `translate3d` y resaltado de sintaxis | `T-18` | `ADR-0002`, `#4 Secuencia < 16 ms` | ✅ Hecho |
| `T-20` | `[feat:ui]` | Implementar `VisualKeyboard.tsx` (ANSI/ISO/JIS dinámico sincronizado por `KeyboardEvent.code` + dedo) | `T-10`, `T-19` | `ADR-0001`, `#3 Flujo` | ✅ Hecho |
| `T-21` | `[feat:ui]` | Implementar `Landing.tsx` (*Try-before-Login* sin muro de registro + barra rápida ANSI/ISO y Track) | `T-19`, `T-16` | `#7 User Happy Path v1.1.0` | ✅ Hecho |
| `T-22` | `[feat:ui]` | Implementar `LiveHud.tsx` (`avancePct`, WPM, precisión, racha) y `SessionSummary.tsx` (mapa de calor IKI) | `T-19` | `#13 Dataflow` | ✅ Hecho |
| `T-23` | `[feat:core]` | Persistir sesiones Guest y `KeyboardProfile` en `IndexedDB` con cola *offline* | `T-18`, `T-22` | `ADR-0004`, `NFR-05` | ✅ Hecho |
| `T-24` | `[test]` `[audit/validate]` | Pruebas de componentes UI + verificación de presupuesto `< 16 ms` local + cierre Sprint 2 | `T-23` | `NFR-01`, `NFR-02` | ✅ Hecho |

### Sprint 3 — `services/api-go`, Cloud SQL, Guest Merge ACID y Terraform GCP (`T-25` a `T-32` · 🟢 Fase 1)

| ID | Etiqueta | Tarea / Subtarea | Dep. | Referencia | Estado |
| :-: | :--- | :--- | :---: | :--- | :---: |
| `T-25` | `[scaffold/chore]` | Scaffold `services/api-go` (`go.mod`, `Dockerfile` distroless, router, healthcheck `/healthz`) | `T-05` | `ADR-0003`, `#11 CI/CD` | ✅ Hecho |
| `T-26` | `[feat:core]` | Implementar repositorio PostgreSQL (`001_init.sql`) y puerto `TelemetryPublisherPort` (modo ligero MVP) | `T-25` | `ADR-0004`, `001_init.sql` | ✅ Hecho |
| `T-27` | `[feat:core]` `[test]` | Implementar middleware JWT (GCP Identity Platform) + `GET /v1/capsules` y `GET /v1/users/me/dashboard` | `T-26` | `openapi/v1.yaml v1.0.1` | ✅ Hecho |
| `T-28` | `[feat:core]` `[test]` | Implementar `POST /v1/auth/merge-guest` (transacción ACID `UPSERT keyboard_profiles` → `ON CONFLICT DO NOTHING`) | `T-27` | `ATAM v1.0.1`, `#8 Secuencia` | ✅ Hecho |
| `T-29` | `[feat:core]` `[test]` | Implementar `POST /v1/sessions` (idempotente por `session_id` UUID) + tests de contrato OpenAPI | `T-28` | `openapi/v1.yaml v1.0.1` | ✅ Hecho |
| `T-30` | `[feat:core]` `[test]` | Implementar `HttpSyncAdapter` en `apps/web` con idempotencia y *exponential backoff + jitter* | `T-23`, `T-29` | `#10a Core Hexagonal v1.0.1` | ✅ Hecho |
| `T-31` | `[scaffold/chore]` | Crear Terraform base en `infra/gcp/` (Cloud Run `min-instances=0`, Cloud SQL, Cloud Storage + CDN, Billing Alert) | `T-25` | `#6 Foundations`, `NFR-09` | ✅ Hecho |
| `T-32` | `[audit/validate]` | Agregar jobs de Go (`golangci-lint`, `go test`) y Terraform (`fmt/validate`) a `.github/workflows/ci.yml` | `T-29`, `T-31` | `#11 CI/CD v1.0.1` | ✅ Hecho |

### Sprint 4 — Cierre MVP: E2E `< 16 ms`, *Offline-First*, SLOs y Deploy (`T-33` a `T-37` · 🟢 Fase 1)

| ID | Etiqueta | Tarea / Subtarea | Dep. | Referencia | Estado |
| :-: | :--- | :--- | :---: | :--- | :---: |
| `T-33` | `[test]` | Implementar prueba E2E Playwright de latencia (`NFR-01`: P99 `< 16 ms` a 100 WPM simulados) | `T-24`, `T-30` | `nfrs-slos.md` (`NFR-01`) | ✅ Hecho |
| `T-34` | `[test]` | Implementar prueba E2E *offline-first* (sesión sin red → reconexión → `merge-guest` sin duplicados) | `T-33` | `NFR-05`, `ATAM v1.0.1` | ✅ Hecho |
| `T-35` | `[scaffold/chore]` | Desplegar MVP en entorno GCP `dev` y `staging` (Cloud CDN + Cloud Run + Cloud SQL) | `T-31`, `T-34` | `#11 CI/CD` | ✅ Hecho |
| `T-36` | `[audit/validate]` | Configurar dashboards y alertas de SLOs en Cloud Monitoring (`NFR-02`, `NFR-03`, `NFR-04`, `NFR-10`) | `T-35` | `nfrs-slos.md v1.0.1` | ✅ Hecho |
| `T-37` | `[docs]` `[audit/validate]` | Ejecutar *smoke test* end-to-end en `staging` y publicar tag **`v1.0.0-mvp`** | `T-36` | `docs/pm/sprint-01.md` | ✅ Hecho |

### Fase 2 (V1.1) — Analítica Python, Noticias, *Ghost* y Badges LinkedIn (`T-38` a `T-44` · 🟡)

| ID | Etiqueta | Tarea / Subtarea | Dep. | Referencia | Estado |
| :-: | :--- | :--- | :---: | :--- | :---: |
| `T-38` | `[feat:core]` | Activar adaptador **Cloud Pub/Sub → BigQuery** en `TelemetryPublisherPort` (`api-go`) | `T-37` | `ADR-0004`, `#6 Foundations` | ✅ Hecho |
| `T-39` | `[scaffold/chore]` `[feat:core]` | Scaffold `services/analytics-py` (Cloud Run Jobs) + cálculo de `weak_key_profiles` desde BigQuery | `T-38` | `ADR-0003`, `#13 Dataflow` | ✅ Hecho |
| `T-40` | `[feat:core]` `[test]` | Implementar curador diario de noticias por tema (cápsulas 40–70 palabras publicadas a Cloud CDN) | `T-39` | `analisis-exploratorio.md` (Océano #5) | ✅ Hecho |
| `T-41` | `[feat:core]` `[feat:ui]` | Implementar grabación y reproducción de **`GhostTrack`** (`GET /v1/ghosts/{capsuleId}` + *Ghost Caret*) | `T-37` | `#9 ERD`, `#7 Happy Path` | ✅ Hecho |
| `T-42` | `[feat:core]` `[test]` | Implementar `POST /v1/certifications/challenges` y consumo atómico SQL (`409 Conflict`) en `api-go` | `T-37` | `ADR-0005 v1.0.2`, `001_init.sql` | ✅ Hecho |
| `T-43` | `[feat:core]` `[test]` | Implementar `POST /v1/certifications/verify` (IKI síncrono `< 50 ms` + firma Ed25519 Secret Manager) y `GET /v1/badges/{id}/verify` | `T-42` | `ADR-0005`, `#12 STRIDE` | ✅ Hecho |
| `T-44` | `[feat:ui]` `[audit/validate]` | Flujo UI Modo Certificación + botón "Añadir a LinkedIn" + auditoría batch IKI en `analytics-py` | `T-43`, `T-39` | `#7 Happy Path`, `NFR-07` | ✅ Hecho |

### Fase 3 (V2) — Modo Arcade *WordTris/CodeTris*, Rust/WASM y Desktop (`T-45` a `T-48` · 🟠)

| ID | Etiqueta | Tarea / Subtarea | Dep. | Referencia | Estado |
| :-: | :--- | :--- | :---: | :--- | :---: |
| `T-45` | `[feat:ui]` `[test]` | Implementar Modo Arcade **WordTris / CodeTris** (Canvas 2D, mecánica SRS + inyección de `weak_key_profiles`) | `T-39` | `ADR-0002`, `analisis-exploratorio.md` | ✅ Hecho |
| `T-46` | `[feat:core]` | Portar el núcleo de `packages/typing-engine` a **Rust → WebAssembly (`wasm-bindgen`)** tras `SessionControllerPort` | `T-14` | `ADR-0001`, `#10a Core Hexagonal` | ✅ Hecho |
| `T-47` | `[test]` `[audit/validate]` | Ejecutar la misma suite TDD de 9 casos borde contra el módulo **Rust/WASM** (paridad 100%) | `T-46` | `ADR-0001`, `#3 Matriz TDD` | ✅ Hecho |
| `T-48` | `[scaffold/chore]` `[feat:ui]` | Empaquetar versión **Desktop Companion (Tauri + WASM)** multiplataforma (Windows/macOS/Linux) | `T-47` | `ADR-0001`, Océano #9 | ✅ Hecho |

### Fase 4 (Escala) — B2B / EdTech e Idiomas (`T-49` a `T-50` · 🔵)

| ID | Etiqueta | Tarea / Subtarea | Dep. | Referencia | Estado |
| :-: | :--- | :--- | :---: | :--- | :---: |
| `T-49` | `[feat:core]` `[feat:ui]` | Implementar Multi-tenancy, RBAC y paneles analíticos B2B/Bootcamps sobre BigQuery | `T-44` | `#0 C4 L1`, Océano #10 | ✅ Hecho |
| `T-50` | `[feat:core]` `[feat:ui]` | Habilitar Track Bilingüe / Aprendizaje de Idiomas tecleando noticias y frases paralelas | `T-40` | Océano #11 | ✅ Hecho |

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Baseline | Creación del Plan Maestro Estandarizado de Sprints (Scrum + Kanban + Contract-First) cubriendo los 42 archivos del repositorio. |
| `v1.1.0` | 2026-12-30 | Baseline | Agregado catálogo correlacionado de **50 tareas (`T-01` a `T-50`)** con dependencias progresivas y enlace a `AGENTS.md`. |
| `v1.2.0` | 2026-12-30 | Baseline | Sprint 1 cerrado al 100% (`T-01` a `T-14` ✅ Hecho; `12/12` tests TDD y `tsc --noEmit` en verde). `T-15` marcada como siguiente (Sprint 2). |
| `v1.3.0` | 2026-12-30 | Baseline | Sprint 2 cerrado al 100% (`T-15` a `T-24` ✅ Hecho; `16/16` tests TDD, `apps/web` SolidJS `14.78 kB gzip`). `T-25` marcada como siguiente (Sprint 3). |
| `v1.4.0` | 2026-12-30 | Baseline | Completado **Sprint 2.5 UX/UI & Fixes** ([sprint-02.5-ux-ui.md](./sprint-02.5-ux-ui.md): `BUG-01`, `BUG-02`, `UX-01`–`UX-04`, `17/17` tests TDD). Listo para Sprint 3 (`T-25`). |
| `v1.4.1` | 2026-12-30 | Baseline | Enlazado sprint adicional planificado [sprint-03.5-catalogo-vistas.md](./sprint-03.5-catalogo-vistas.md) (`v1.0.0`, Catálogo `.json` + 6 vistas) sin modificar ni renumerar `T-01`–`T-50`. |
| `v1.5.0` | 2026-12-30 | Baseline | **Sprint 3 cerrado al 100%** (`T-25`–`T-32` ✅ Hecho; `32/50` tareas completadas): `services/api-go` (AIP-148 + ACID), `HttpSyncAdapter` (`22/22` TDD), `infra/gcp` Terraform y CI Go/Terraform. |
| `v1.6.0` | 2026-12-30 | Baseline | **Sprint 4 y Fase 1 MVP cerrados al 100%** (`T-33`–`T-37` ✅ Hecho; `37/50` tareas = `74%` + Sprint 3.5): Playwright E2E, `deploy-gcp.yml`, `monitoring.tf`, `smoke-test-staging.py`, [release-v1.0.0-mvp.md](./release-v1.0.0-mvp.md) y tag **`v1.0.0-mvp`**. |
| `v1.7.0` | 2026-12-31 | Baseline | Homologación V&V (`scripts/validate-pm-docs.py`, `AGENTS.md v1.2.0`): unificadas las 7 columnas (con `Estado`) en Sprints 1–4, enlazados todos los tableros `./sprint-*.md`, alineados `2.1`–`2.5` y actualizado Sprint 3.5 a `Completado`. |
| `v1.7.1` | 2026-12-31 | Baseline | Apertura y enlace del tablero operativo [sprint-05.md](./sprint-05.md) (`v1.0.0`, Fase 2 `T-38`–`T-41`) con Guía de Comandos Antigravity por tarea. |
| `v1.8.0` | 2026-12-31 | Baseline | **`T-38` completada (`38/50` tareas = `76%`):** `PubSubTelemetryPublisher` asíncrono en `api-go`, `pubsub-emulator` en Docker, `infra/gcp/pubsub.tf` y `6/6` E2E DB+Auth+Pub/Sub en verde. Siguiente: `T-39` (`services/analytics-py`). |
| `v1.9.0` | 2026-12-31 | Baseline | **`T-39` completada (`39/50` tareas = `78%`, `85ea55b`):** `services/analytics-py` hexagonal (`--once` / worker), cálculo de `weak_key_profiles` (EMA), `weak_keys[]` en `api-go`, `4/4` `pytest` y `7/7` E2E en verde. Siguiente: `T-40`. |
| `v1.10.0` | 2026-12-31 | Baseline | **`T-40` completada (`40/50` tareas = `80%`, `2440509`):** curador diario de noticias (`news_curator.py`, 40–70 palabras NFC/ASCII, `NewsPublisherPort`, pipe `--curate-stdin`, `7/7` `pytest`). Siguiente: `T-41` (`GhostTrack` + *Ghost Caret*). |
| `v1.11.0` | 2026-12-31 | Baseline | **Sprint 5 cerrado al 100% (`41/50` tareas = `82%`, `f1f39c2`):** `T-41` (`GhostTrack` `O(log N)`, `GET /v1/ghosts/{capsuleId}`, Ghost Caret GPU `< 16 ms`, `31/31` Vitest, `9/9` Go tests, `7/7` `pytest`, `7/7` E2E). Siguiente: Sprint 6 (`T-42`–`T-44`, Certificación Ed25519). |
| `v1.11.1` | 2026-12-31 | Baseline | Apertura y enlace del tablero operativo [sprint-06.md](./sprint-06.md) (`v1.0.0`, cierre Fase 2 `T-42`–`T-44`) bajo estándar `V&V-5` (`AGENTS.md v1.2.1`). |
| `v1.12.0` | 2026-12-31 | Baseline | **`T-42` completada (`42/50` tareas = `84%`, `ce0e8df`):** `POST /v1/certifications/challenges` + consumo atómico SQL (`409 Conflict`), test concurrente 10 goroutines y `8/8` E2E PostgreSQL real. Siguiente: `T-43` (Ed25519 + IKI `< 50 ms`). |
| `v1.13.0` | 2026-12-31 | Baseline | **`T-43` completada (`43/50` tareas = `86%`, `a58fb9c`):** `POST /v1/certifications/verify` (IKI síncrono `< 1 ms` + firma Ed25519 Open Badges 3.0), `GET /v1/badges/{id}/verify` público (0 PII), `13/13` tests Go y `9/9` E2E PostgreSQL real. Siguiente: `T-44` (UI Certificación + LinkedIn + cierre Fase 2 `v1.1.0`). |
| `v1.14.0` | 2026-12-31 | Baseline | **Sprint 6 y Fase 2 cerrados al 100% (`44/50` tareas = `88%`, `9aeb477`, tag `v1.1.0`):** `T-44` (`BadgesView.tsx` + Modo Certificación + botón LinkedIn + verificador público Ed25519 + `badges[]` en `api-go` + auditor batch IKI en `analytics-py`). Siguiente: Fase 3 (`T-45` WordTris/CodeTris Canvas 2D + `T-46`–`T-48` Rust/WASM y Tauri). |
| `v1.15.0` | 2026-12-31 | Baseline | **Inicio de Fase 3 y `T-45` completada (`45/50` tareas = `90%`, `0b90610`):** abierto [sprint-07.md](./sprint-07.md) (`v1.0.0`) y entregado Modo Arcade **WordTris / CodeTris** (Canvas 2D HiDPI 60 FPS + SRS + inyección `weak_key_profiles`, `37/37` Vitest). Siguiente: `T-46` (Rust/WASM). |
| `v1.16.0` | 2026-12-31 | Baseline | **`T-46` completada (`46/50` tareas = `92%`, `febad21`):** crate Rust puro `packages/typing-engine-wasm` (`3/3` `cargo test`, `.wasm` `319 KB` compilado en Docker `rust:1.83-slim`, `WasmSessionControllerAdapter` sobre `SessionControllerPort`). Siguiente: `T-47` (suite de paridad 100% en 9 casos borde). |
| `v1.17.0` | 2027-01-01 | Baseline | **`T-47` completada (`47/50` tareas = `94%`, `33b5774`):** paridad 100% bit-a-bit TS vs Rust/WASM en los 9 casos borde + `BUG-005`/`BUG-010` + benchmark 500 pulsaciones P99 `< 16 ms` (`49/49` Vitest). Siguiente: `T-48` (Desktop Companion Tauri + WASM). |
| `v1.18.0` | 2027-01-01 | Baseline | **Sprint 7 y Fase 3 cerrados al 100% (`48/50` tareas = `96%`, `68bdea7`, tag `v2.0.0`):** `T-48` (`apps/desktop-tauri` Tauri v2 + `DesktopEngineBridge` sobre `typing-engine-wasm` `rlib` + `apps/web/dist`). Siguiente: Fase 4 (`T-49` B2B/RBAC + `T-50` Track Bilingüe). |
| `v1.19.0` | 2027-01-01 | Baseline | **Inicio de Fase 4 y `T-49` completada (`49/50` tareas = `98%`, `2357bc8`):** abierto [sprint-08.md](./sprint-08.md) (`v1.0.0`), agregadas tablas multi-tenant (`organizations`, `organization_members`), 4 endpoints `/v1/orgs*` con RBAC (`403 Forbidden`) y vista `OrgAnalyticsView.tsx`. Siguiente y última tarea: `T-50` (Track Bilingüe). |
| `v2.0.0` | 2027-01-02 | Baseline | **PLAN MAESTRO COMPLETADO AL 100% (`50/50` tareas ✅, `1f5318c`, tag `v2.1.0`):** `T-50` (Track Bilingüe ES↔EN con cápsulas paralelas `.json` y pista de traducción en `TypingBoard.tsx`). Todas las fases (1 MVP `v1.0.0-mvp`, 2 V1.1 `v1.1.0`, 3 V2 `v2.0.0` y 4 Escala `v2.1.0`) cerradas en verde. |
| `v2.0.1` | 2027-01-02 | Baseline | Añadida etiqueta de **Etapa de Producto** (`Alpha Completa / Feature-Complete` · siguiente gate: `Beta Cerrada` = Fases A + C) alineada con el *Release Lifecycle* de `engineering-playbook-runbook.md` y `AGENTS.md v1.3.1`. |
