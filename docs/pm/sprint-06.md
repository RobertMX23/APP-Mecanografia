# Plan de Sprint 6 (Cierre Fase 2 — V1.1) — Certificación Antifraude (`409 Conflict`), Firma Ed25519 (Open Badges 3.0) y LinkedIn

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v2.0.0`  
**Estado:** `Completado`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-31`  
**Plan Maestro:** [plan-desarrollo-sprints.md](./plan-desarrollo-sprints.md) (`T-42`–`T-44`)  
**Guía de Agentes:** [AGENTS.md](../../AGENTS.md) (`v1.2.1`)  
**Referencias:** [ADR-0005](../arquitectura/adr/ADR-0005-certificacion-ed25519-antifraude-iki.md) · [001_init.sql](../../contracts/sql/001_init.sql) · [openapi/v1.yaml](../../contracts/openapi/v1.yaml)  
**Fase:** Fase 2 (Cierre V1.1 — 🟡 `v1.1.0`: Certificación verificable criptográficamente + LinkedIn)  
**Duración estimada:** `2 – 3 semanas`

---

## 1. Objetivo del Sprint
Cerrar oficialmente la **Fase 2 (V1.1)** entregando el diferenciador clave de **Certificación Verificable Antifraude (`ADR-0005`)**:
1. Emisión y consumo atómico SQL de retos (`POST /v1/certifications/challenges`, **`409 Conflict`** ante reintentos o expiración — 0 *replay attacks*).
2. Verificación síncrona de integridad IKI (`< 50 ms`) + firma criptográfica **Ed25519** (estándar **Open Badges 3.0**) y verificación pública (`GET /v1/badges/{id}/verify`).
3. Flujo UI de **Modo Certificación** en **Medallas** (`apps/web`) con botón **"Añadir a LinkedIn"** + auditoría batch IKI en `services/analytics-py`.

---

## 2. Tablero de Tareas del Sprint 6

| # | IDs Plan Maestro | Etiqueta | Bloque | Tareas concretas | Estado | Criterio de Aceptación (*Definition of Done*) |
| :-: | :---: | :--- | :--- | :--- | :---: | :--- |
| **6.1** | `T-42` | `[feat:core]` `[test]` | **Retos Atómicos `POST /v1/certifications/challenges` (`409 Conflict`)** | Implementar creación de reto con TTL (`expire_time`, `certification_challenges` en `001_init.sql`) y consumo atómico SQL (`UPDATE ... WHERE consumed_at IS NULL AND expires_at > NOW() RETURNING`) devolviendo `409 Conflict` si ya fue usado/expirado + test concurrente `-race`. | ✅ Hecho | `10/10` tests Go (`10 goroutines → 1×200 + 9×409`) y `8/8` E2E PostgreSQL real en verde (`ce0e8df`). |
| **6.2** | `T-43` | `[feat:core]` `[test]` | **Verificación IKI (`< 50 ms`) + Firma Ed25519 (`Open Badges 3.0`)** | Implementar `POST /v1/certifications/verify` (evaluador IKI anti-bot síncrono `< 50 ms`, firma **Ed25519** con llave configurable/Secret Manager, persistencia en `skill_badges`) y `GET /v1/badges/{id}/verify` (verificación pública criptográfica). | ✅ Hecho | `13/13` tests Go (`cert` + `httpapi` + tamper + anti-bot `422`), `9/9` E2E PostgreSQL `JSONB` (0 PII) en verde (`a58fb9c`). |
| **6.3** | `T-44` | `[feat:ui]` `[audit/validate]` | **UI Certificación + Botón LinkedIn + Auditoría Batch IKI** | Conectar vista **Medallas** (`apps/web`) al flujo completo de reto → examen → emisión de badge → botón **"Añadir a LinkedIn"** + tarea de auditoría batch IKI en `services/analytics-py` + release tag **`v1.1.0`**. | ✅ Hecho | `BadgesView.tsx` + LinkedIn + verificador público Ed25519 + `iki_auditor.py` (`34/34` Vitest, `13/13` Go, `10/10` pytest, `9/9` E2E, `39.59 kB` gzip) + tag `v1.1.0` (`9aeb477`). |

---

## 3. Evidencia de Verificación y Cierre
* **`T-42` verificada en vivo (en progreso Sprint 6, commit `ce0e8df`):**
  * `go vet ./... && go test -v ./...` → **10/10 PASS** (`TestCertificationChallengeAtomicConsumeAnd409Conflict`: 10 goroutines concurrentes → `1×200 OK` + `9×409 Conflict`).
  * `scripts/test-db-auth-flow.py` → **8/8 PASS** en PostgreSQL 16 real (`201 Created → 409 cross-user → 200 OK → 409 replay`).
* **`T-43` verificada en vivo (en progreso Sprint 6, commit `a58fb9c`):**
  * `go vet ./... && go test -v ./...` → **13/13 PASS** (`internal/cert`: `EvaluateIKISync` humano vs macro-bot, `Ed25519Signer` firma + verificación + detección de manipulación; `internal/httpapi`: `POST /v1/certifications/verify` `201 Created`, `GET /v1/badges/{id}/verify` `200 OK` sin JWT y 0 PII, rechazo anti-bot `422 Unprocessable Entity`).
  * `scripts/test-db-auth-flow.py` → **9/9 PASS** en PostgreSQL 16 real (firma Ed25519 re-canonizada sobre `JSONB`, verificación pública `verified: true` con `0` PII y rechazo macro-bot `422`).
* **`T-44` verificada en vivo (cierre Sprint 6 y Fase 2 `v1.1.0`, commit `9aeb477`):**
  * `npm run typecheck && npm test` → **34/34 PASS** (`8/8` suites Vitest, incluyendo `apps/web/tests/linkedin.test.ts`).
  * `vite build` (Docker `app-mecanografia-web`) → **`39.59 kB` gzip** (`5.10 kB` CSS gzip, bajo presupuesto `NFR-02 < 150 kB`).
  * `pytest services/analytics-py/tests -v` → **10/10 PASS** (`iki_auditor.py`: humano `PASS`, macro fija `FLAGGED_MACRO`, bot superhumano `FLAGGED_SUPERHUMAN` y pipe CLI `--audit-stdin`).
  * `go vet ./... && go test -v ./...` → **13/13 PASS** (campo aditivo `badges[]` en `GET /v1/users/me/dashboard`).
  * `scripts/test-db-auth-flow.py` → **9/9 PASS** en PostgreSQL 16 + Firebase Auth + Pub/Sub + `api-go` + `analytics-py` reales.
* **Commits de cierre:** `ce0e8df` (`T-42`), `a58fb9c` (`T-43`), `9aeb477` (`T-44` + release **`v1.1.0`**).

---

## 4. Matriz de Ejecución Agéntica (Playbook Antigravity — Estándar Fase 2+)

| ID | Disciplina | Comando Antigravity | Requiere Skill / Plugin | Ganancia / Desempeño esperado | Verificación clave (V&V) |
| :-: | :--- | :---: | :--- | :--- | :--- |
| **`T-42`** | Database + Cybersecurity + Backend | **`/boost`** | `Ninguno` *(PostgreSQL 16 + `go test -race`)* | Previene *race conditions* y *replay attacks* en el consumo atómico de `challenge_id` (`409 Conflict`). | Test concurrente de doble consumo (`200/201` + `409 Conflict`) en Go y PostgreSQL real. |
| **`T-43`** | Cybersecurity + Backend | **`/grill-me`** + **`/boost`** | `Ninguno` *(stdlib `crypto/ed25519` + Open Badges 3.0)* | Garantiza rigor criptográfico (`ADR-0005`), 0 dependencias frágiles y validación IKI síncrona `< 50 ms`. | Verificación Ed25519 en `GET /v1/badges/{id}/verify` + rechazo anti-bot + `go test -race`. |
| **`T-44`** | Frontend + Backend + ML | **`/teamwork`** + **`/browser`** | `Ninguno` *(SolidJS + `analytics-py` + Docker)* | Integra UI de Certificación + enlace LinkedIn + auditoría batch IKI cerrando Fase 2 (`v1.1.0`). | Flujo E2E completo en `:3000` + `pytest` + `vitest` + CI 5/5 en verde. |
| **Cierre** | Gobierno / SRE | **`/compact`** + **`/learn`** | `Ninguno` | Cierra Fase 2 (`44/50` tareas), publica tag `v1.1.0` y refresca la ventana para Fase 3 (`WASM/Arcade`). | `validate-pm-docs.py` (`EXIT=0`) + `--check-drift` (`HEALTHY`). |

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-31 | Planificado | Apertura del Plan Operativo del Sprint 6 (`T-42`–`T-44`, cierre de Fase 2 `v1.1.0`) bajo estándar `AGENTS.md v1.2.1` (7 cols Sec. 2 + Matriz Agéntica 6 cols Sec. 4). |
| `v1.1.0` | 2026-12-31 | En progreso | **`T-42` completada (`✅ Hecho`, `ce0e8df`):** `POST /v1/certifications/challenges`, consumo atómico SQL `UPDATE ... RETURNING` (`409 Conflict`), test concurrente 10 goroutines y `8/8` E2E PostgreSQL real en verde. |
| `v1.2.0` | 2026-12-31 | En progreso | **`T-43` completada (`✅ Hecho`, `a58fb9c`):** `POST /v1/certifications/verify` (IKI síncrono `< 1 ms` + firma Ed25519 Open Badges 3.0 con JSON canónico para `JSONB`), `GET /v1/badges/{id}/verify` público (0 PII), `13/13` tests Go y `9/9` E2E PostgreSQL real en verde. |
| `v2.0.0` | 2026-12-31 | Completado | **Sprint 6 y Fase 2 cerrados al 100% (`T-42`–`T-44` ✅, tag `v1.1.0`):** `BadgesView.tsx` (Modo Certificación + botón "Añadir a LinkedIn" + verificador público Ed25519), `badges[]` en dashboard `api-go`, auditor batch IKI (`iki_auditor.py`, `--audit-iki`/`--audit-stdin`), `34/34` Vitest, `13/13` Go, `10/10` pytest y `9/9` E2E (`9aeb477`). |
