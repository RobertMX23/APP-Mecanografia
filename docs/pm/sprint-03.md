# Plan de Sprint 3 — `services/api-go`, Cloud SQL, Guest Merge ACID y Terraform GCP Base

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.1.1`  
**Estado:** `Completado`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-31`  
**Plan Maestro:** [plan-desarrollo-sprints.md](./plan-desarrollo-sprints.md) (`T-25`–`T-32`)  
**Guía de Agentes:** [AGENTS.md](../../AGENTS.md) (`v1.2.0`)  
**Fase:** Fase 1 (MVP — 🟢 Backend Go + Sync + Infraestructura GCP)  
**Duración estimada:** `2 – 3 semanas`

---

## 1. Objetivo del Sprint
Construir el servicio núcleo en **Go (`services/api-go`, `ADR-0003`)** bajo **Contract-First (`contracts/openapi/v1.yaml` y `contracts/sql/001_init.sql`)** y **Google AIP-148**, integrar la sincronización resiliente en **`apps/web` (`HttpSyncAdapter` con *exponential backoff + jitter*)**, definir la infraestructura base de **GCP en Terraform (`infra/gcp/`, `min-instances=0`)** y ampliar los *Quality Gates* de CI para Go y Terraform.

---

## 2. Tablero de Tareas del Sprint 3

| # | IDs Plan Maestro | Etiqueta | Bloque | Tareas concretas | Estado | Criterio de Aceptación (*Definition of Done*) |
| :-: | :---: | :--- | :--- | :--- | :---: | :--- |
| **3.1** | `T-25`–`T-26` | `[scaffold/chore]` `[feat:core]` | **Scaffold `services/api-go` + Puertos + SQL Contract** | `go.mod`, `Dockerfile` distroless, `cmd/server/main.go`, `/healthz`, `RepositoryPort`, `TelemetryPublisherPort` (modo ligero MVP `ADR-0004`) y queries SQL `001_init.sql`. | ✅ Hecho | Arquitectura hexagonal pura en Go, 0 dependencias frágiles, queries alineadas 1:1 con `001_init.sql`. |
| **3.2** | `T-27`–`T-29` | `[feat:core]` `[test]` | **Handlers REST v1 (AIP-148 + ACID + Idempotencia)** | Middleware JWT (Identity Platform), `GET /v1/capsules`, `GET /v1/users/me/dashboard`, `POST /v1/auth/merge-guest` (ACID: `UPSERT keyboard_profiles` → `ON CONFLICT DO NOTHING`), `POST /v1/sessions` (`202 Accepted` idempotente) + suite `server_test.go`. | ✅ Hecho | Tests Go validan 401 sin JWT, ACID order, idempotencia ante reintentos y campos AIP-148. |
| **3.3** | `T-30` | `[feat:core]` `[test]` | **`HttpSyncAdapter` en `apps/web` (*Backoff + Jitter*)** | Adaptador HTTP resiliente con `Idempotency-Key`, reintentos con *exponential backoff + jitter* y pruebas unitarias TDD en Vitest (`http-sync.test.ts`). | ✅ Hecho | `npm run typecheck`, `npm test` (`22/22`) y `npm run build:web` en verde. |
| **3.4** | `T-31` | `[scaffold/chore]` | **Terraform Base GCP (`infra/gcp/`)** | `versions.tf`, `variables.tf`, `cloud_run.tf` (`min_instance_count = 0`), `cloud_sql.tf`, `cdn_storage.tf`, `billing.tf` (alertas `NFR-09`) y `outputs.tf`. | ✅ Hecho | `terraform -chdir=infra/gcp fmt -check` en verde localmente (`Terraform v1.16.6`). |
| **3.5** | `T-32` | `[audit/validate]` | **CI Go + Terraform + Cierre Sprint 3** | Jobs `go-api` (`go vet`, `go test -race`) y `terraform-gcp` (`fmt`, `validate`) en `.github/workflows/ci.yml` + cierre de `sprint-03.md` y `plan-desarrollo-sprints.md`. | ✅ Hecho | CI actualizado, `sync-architecture.py --check` y `docs/manifest.json` sincronizados. |

---

## 3. Evidencia de Verificación y Cierre
* `npm run typecheck` → **0 errores** en los 4 workspaces.
* `npm test` (`vitest run`) → **4 archivos / 22 tests pasados (`41 ms`)** (incluyendo 3 tests TDD de `HttpSyncAdapter` con *exponential backoff + jitter*).
* `npm run build:web` (`vite build`) → **OK en `489 ms`** (`JS: 17.08 kB gzip`, `CSS: 2.50 kB gzip`).
* `terraform -chdir=infra/gcp fmt -check` → **OK (Terraform `v1.16.6`)**.
* `.\.venv\Scripts\python.exe scripts/sync-architecture.py --check` → **OK (8 tablas SQL + BigQuery)**.
* `services/api-go` (`go vet` + `go test -race ./...`) → **Configurado y automatizado en GitHub Actions CI (`go-api` job)**.
* **Commits de cierre en `origin/main`:** `219dce0` (Sprint 3 `T-25`–`T-32`: `services/api-go`, `HttpSyncAdapter`, `infra/gcp` Terraform y CI Go/Terraform).

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | En progreso | Apertura del plan operativo del Sprint 3 (`T-25`–`T-32`) bajo `AGENTS.md v1.1.1`. |
| `v1.1.0` | 2026-12-30 | Completado | Sprint 3 cerrado al 100% (`T-25`–`T-32`): `services/api-go` hexagonal + tests, `HttpSyncAdapter` (`22/22` TDD), `infra/gcp` Terraform y CI Go/Terraform en verde. |
| `v1.1.1` | 2026-12-31 | Completado | Homologación V&V (`validate-pm-docs.py`): agregados commits SHA de cierre (`219dce0`) y referencia a `AGENTS.md v1.2.0`. |
