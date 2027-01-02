# Plan de Sprint 8 (Fase 4 — Escala & Cierre Total `50/50`) — B2B Multi-Tenancy/RBAC y Track Bilingüe

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v2.0.0`  
**Estado:** `Completado`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2027-01-01`  
**Plan Maestro:** [plan-desarrollo-sprints.md](./plan-desarrollo-sprints.md) (`T-49`–`T-50`)  
**Guía de Agentes:** [AGENTS.md](../../AGENTS.md) (`v1.2.1`)  
**Referencias:** [001_init.sql](../../contracts/sql/001_init.sql) · [openapi/v1.yaml](../../contracts/openapi/v1.yaml) · [modelo-datos-erd.md](../arquitectura/diagramas/modelo-datos-erd.md)  
**Fase:** Fase 4 (Escala — 🔵 `v2.1.0`: B2B/Bootcamps Multi-tenant RBAC + Track Bilingüe)  
**Duración estimada:** `2 – 3 semanas`

---

## 1. Objetivo del Sprint
Completar las últimas 2 tareas del Plan Maestro (`49/50` → `50/50 = 100%`):
1. **Multi-tenancy, RBAC y Paneles Analíticos B2B / Bootcamps (`T-49`):** tablas `organizations` y `organization_members`, aislamiento estricto por `org_id`, guard RBAC (`owner | admin | instructor | member`, `403 Forbidden`) y vista `Equipos B2B`.
2. **Track Bilingüe / Aprendizaje de Idiomas (`T-50`):** cápsulas paralelas ES↔EN (noticias y frases bilingües) integradas en `packages/content-packs` y `apps/web` con pista de traducción en vivo.

---

## 2. Tablero de Tareas del Sprint 8

| # | IDs Plan Maestro | Etiqueta | Bloque | Tareas concretas | Estado | Criterio de Aceptación (*Definition of Done*) |
| :-: | :---: | :--- | :--- | :--- | :---: | :--- |
| **8.1** | `T-49` | `[feat:core]` `[feat:ui]` | **Multi-tenancy, RBAC y Paneles Analíticos B2B / Bootcamps** | Agregar `organizations` y `organization_members` en `001_init.sql` (+ sync ERD 10 tablas), 4 endpoints `/v1/orgs*` en `openapi/v1.yaml` y `api-go` con RBAC (`403` a `member` y externos) + vista `OrgAnalyticsView.tsx` en `apps/web`. | ✅ Hecho | `14/14` tests Go (`TestMultiTenantRBACAndOrgAnalytics`), `49/49` Vitest, `vite build` (`48.82 kB` gzip) y `14/14` rutas Go=OpenAPI=Inventario (`2357bc8`). |
| **8.2** | `T-50` | `[feat:core]` `[feat:ui]` | **Track Bilingüe / Aprendizaje de Idiomas (ES ↔ EN)** | Agregar track `bilingue` con cápsulas paralelas ES↔EN (frases y noticias) en `packages/content-packs`, pista de traducción paralela en `TypingBoard.tsx` y tests Vitest NFC/ASCII + cierre total `50/50`. | ✅ Hecho | `21` cápsulas `.json` auto-descubiertas (`3` bilingües ES↔EN con `parallelTranslation`), pista paralela toggleable en `TypingBoard.tsx`, `49/49` Vitest, `vite build` (`50.04 kB` gzip) y cierre `50/50` con tag `v2.1.0` (`1f5318c`). |

---

## 3. Evidencia de Verificación y Cierre
* **`T-49` verificada en vivo (en progreso Sprint 8, commit `2357bc8`):**
  * `scripts/sync-architecture.py --sync --bump && --check` → `modelo-datos-erd.md` actualizado automáticamente (**10 tablas SQL + BigQuery**, `v1.0.4`).
  * `go vet ./... && go test -v ./...` → **14/14 PASS** (`TestMultiTenantRBACAndOrgAnalytics`: `owner 201/200`, `member 403 Forbidden`, `outsider 403 Forbidden`).
  * `npm run typecheck && npm test && npm run build:web` → **5/5 workspaces**, **49/49 Vitest PASS**, bundle **`48.82 kB` gzip**.
* **`T-50` verificada en vivo (cierre Sprint 8, Fase 4 y Plan Maestro `50/50 = 100%`, commit `1f5318c`):**
  * `npm run typecheck && npm test && npm run build:web` → **5/5 workspaces**, **49/49 Vitest PASS** (`10/10` archivos, incl. `catalog.test.ts` validando `>= 21` `.json` y `>= 3` cápsulas bilingües con `parallelTranslation`), bundle **`50.04 kB` gzip** (`NFR-02 < 150 kB`).
  * `validate-pm-docs.py` → **`50/50 tareas cuadradas`** (`100%` del Plan Maestro).
* **Commits de cierre:** `2357bc8` (`T-49`), `1f5318c` (`T-50` + release **`v2.1.0`**).

---

## 4. Matriz de Ejecución Agéntica (Playbook Antigravity — Estándar Fase 2+)

| ID | Disciplina | Comando Antigravity | Requiere Skill / Plugin | Ganancia / Desempeño esperado | Verificación clave (V&V) |
| :-: | :--- | :---: | :--- | :--- | :--- |
| **`T-49`** | Database + Backend + Security + Frontend | **`/plan`** + **`/boost`** | `Ninguno` *(SQL + Go + SolidJS)* | Garantiza aislamiento multi-tenant Contract-First (`001_init.sql` → ERD → `v1.yaml` → `api-go` → `apps/web`) con RBAC `403`. | `14/14` Go tests (aislamiento `403`), `14/14` rutas paridad semántica y `49/49` Vitest. |
| **`T-50`** | Content Architecture + Frontend UX | **`/plan`** | `Ninguno` *(Content Packs + SolidJS)* | Habilita el Océano Azul #11 (aprender idiomas tecleando texto paralelo ES↔EN) y cierra el `50/50` del Plan Maestro. | Tests Vitest de cápsulas bilingües + `validate-pm-docs.py` (`50/50`) + `--check-drift --ci` (`HEALTHY`). |

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2027-01-01 | En progreso | Apertura del Sprint 8 (Fase 4 `T-49`–`T-50`) y cierre de **`T-49`** (`✅ Hecho`, `2357bc8`): Multi-tenancy (`organizations`, `organization_members`), RBAC (`403 Forbidden`), 4 endpoints `/v1/orgs*` y vista `OrgAnalyticsView.tsx`. |
| `v2.0.0` | 2027-01-02 | Completado | **Sprint 8, Fase 4 y Plan Maestro cerrados al 100% (`50/50` tareas ✅, tag `v2.1.0`):** `T-50` (Track Bilingüe ES↔EN con 3 cápsulas paralelas `.json` en `catalog/noticias/` y pista de traducción paralela en `TypingBoard.tsx`, `49/49` Vitest, `50.04 kB` gzip — `1f5318c`). |
