# Plan de Sprint 5 (Fase 2 — V1.1) — Event-Driven Pub/Sub, `analytics-py`, Curador Diario y *Ghost Caret*

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.4.0`  
**Estado:** `En progreso`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-31`  
**Plan Maestro:** [plan-desarrollo-sprints.md](./plan-desarrollo-sprints.md) (`T-38`–`T-41`)  
**Guía de Agentes:** [AGENTS.md](../../AGENTS.md) (`v1.2.1`)  
**Fase:** Fase 2 (V1.1 — 🟡 Sprints 5–6: Analítica Python, Curador Diario y *GhostTrack*; Sprint 6 cubrirá `T-42`–`T-44` Certificación Ed25519)  
**Duración estimada:** `3 – 4 semanas`

---

## 1. Objetivo del Sprint
Activar la capa **Event-Driven / OLAP (`ADR-0003`, `ADR-0004`)** sin afectar el presupuesto `< 16 ms` del cliente (`NFR-01`):
1. Conectar `TelemetryPublisherPort` en `services/api-go` hacia **Cloud Pub/Sub → BigQuery** (con emulador/adaptador local en Docker Compose).
2. Crear **`services/analytics-py`** (Cloud Run Jobs) para calcular `weak_key_profiles` (bigramas lentos/con error) y ejecutar el **curador diario de noticias** (cápsulas 40–70 palabras NFC/ASCII hacia Cloud CDN).
3. Implementar **`GhostTrack`** (`GET /v1/ghosts/{capsuleId}`) y el **Ghost Caret** asíncrono en `apps/web` manteniendo `P99 < 16 ms`.

---

## 2. Tablero de Tareas del Sprint 5

| # | IDs Plan Maestro | Etiqueta | Bloque | Tareas concretas | Estado | Criterio de Aceptación (*Definition of Done*) |
| :-: | :---: | :--- | :--- | :--- | :---: | :--- |
| **5.1** | `T-38` | `[feat:core]` `[test]` | **Event-Driven `TelemetryPublisherPort` (Pub/Sub → BigQuery)** | Activar adaptador Pub/Sub en `services/api-go` (con fallback/emulador local en `docker-compose.yml`), esquema de evento `keystroke_events` sin PII (`NFR-08`) y tests Go (`go test -race`). | ✅ Hecho | Publicación asíncrona no bloquea `POST /v1/sessions` (`9.4 ms < 50 ms`) y `6/6` tests Go + E2E Pub/Sub en verde. |
| **5.2** | `T-39` | `[scaffold/chore]` `[feat:core]` `[test]` | **Scaffold `services/analytics-py` + `weak_key_profiles`** | Estructura Python aislada (`.venv` + `Dockerfile` Cloud Run Job), pipeline de lectura de eventos IKI y cálculo de `weak_key_profiles` (top bigramas lentos/con error) escribiendo a PostgreSQL/BigQuery + `pytest`. | ✅ Hecho | `4/4` `pytest` en verde, `analytics-py` en Docker y `weak_keys[]` (`['f->ñ', 'j->f']`) visibles en `GET /v1/users/me/dashboard` (`85ea55b`). |
| **5.3** | `T-40` | `[feat:core]` `[test]` | **Curador Diario de Noticias (40–70 palabras)** | Módulo curador en `services/analytics-py` que genera cápsulas limpias normalizadas a Unicode NFC / ASCII (`capsule.schema.json`), publicables a Cloud Storage/CDN y consumibles por `GET /v1/capsules`. | ✅ Hecho | `news_curator.py`, `NewsPublisherPort`, pipe `--curate-stdin` y `7/7` `pytest` en verde (`2440509`). |
| **5.4** | `T-41` | `[feat:core]` `[feat:ui]` `[test]` | **`GhostTrack` + *Ghost Caret* (`< 16 ms`)** | Endpoint `GET /v1/ghosts/{capsuleId}` en `api-go`, grabación/serialización ligera de timeline en `typing-engine` y renderizado de 2.º caret (`translate3d`) en `TypingBoard.tsx` + test E2E Playwright (`NFR-01`). | ⚪ Pendiente | *Ghost Caret* fluido en `localhost:3000` sin degradar `P99 < 16 ms` y CI 5/5 en verde. |

---

## 3. Evidencia de Verificación y Cierre
* **`T-38` verificado en vivo (en progreso Sprint 5):**
  * `go vet ./... && go test -v ./...` (Docker `golang:1.23-alpine`) → **8/8 PASS** (incluyendo `AsyncNonBlockingAndZeroPII`, `RetriesTransient503` y `CachesGCPToken`, commit hardening `9684c82`).
  * `terraform -chdir=infra/gcp fmt -check` → **OK** (`infra/gcp/pubsub.tf` + `cloud_run.tf`).
  * `scripts/test-db-auth-flow.py` → **7/7 PASS** (`POST /v1/sessions` en `24.2 ms`, 0 PII → `pubsub-emulator:8085` → `analytics-py` → PostgreSQL `weak_key_profiles` → `GET /v1/users/me/dashboard` devolviendo `['f->ñ', 'j->f']`).
  * `pytest services/analytics-py/tests -v` (`.venv\`) → **7/7 PASS (`0.56 s`)** (`T-39` `85ea55b` + `T-40` `2440509`: RSS/Atom, recorte 40–70 palabras, NFC/ASCII, `capsule.schema.json` y `--curate-stdin`, integrado en CI).
* *(Los Commits de cierre finales del Sprint 5 se consolidarán al completar `T-39`–`T-41`).*

---

## 4. Matriz de Ejecución Agéntica (Playbook Antigravity — Estándar Fase 2+)

> **Uso:** cada `ID` de la Sección 2 tiene aquí su estrategia de ejecución óptima en Antigravity (disciplina, comando `/`, skill/plugin requerido, ganancia esperada y prueba V&V falseable).

| ID | Disciplina | Comando Antigravity | Requiere Skill / Plugin | Ganancia / Desempeño esperado | Verificación clave (V&V) |
| :-: | :--- | :---: | :--- | :--- | :--- |
| **`T-38`** | Backend + Data Pipeline | **`/plan`** | `Ninguno` *(Go Docker + Pub/Sub emulador)* | Alinea contrato de eventos e interfaz `TelemetryPublisherPort` antes de codificar, evitando retrabajo. | `go test -race ./...` + `POST /v1/sessions` `< 50 ms` sin PII (`NFR-08`). |
| **`T-39`** | Data Pipeline + ML | **`/grill-me`** → **`/plan`** | `Ninguno` *(`.venv` + `pytest`)* | 3 preguntas de diseño fijan el algoritmo de bigramas y el esquema OLAP → OLTP desde el primer intento. | `pytest` en verde + `weak_key_profiles` devuelto en `GET /v1/users/me/dashboard`. |
| **`T-40`** | Data Pipeline + Contenido | **`/plan`** | `automation` *(opcional, si se programa curación diaria)* | Define fuentes, normalización NFC/ASCII y longitud 40–70 palabras antes de automatizar la ejecución. | Validación `capsule.schema.json` + tests NFC/ASCII en verde. |
| **`T-41`** | Frontend + UX/UI | **`/boost`** + **`/browser`** | `chrome-devtools-plugin` *(opcional para profiling FPS)* | Protege el presupuesto `< 16 ms` (`NFR-01`) al animar un 2.º caret simultáneo y valida fluidez visual real. | Playwright E2E `NFR-01` (`< 16 ms` / CI 5/5 en verde) + inspección visual en `:3000`. |
| **`T-42`** *(Sprint 6)* | Database + Cybersecurity | **`/boost`** | `Ninguno` *(PostgreSQL 16 + `go test -race`)* | Previene *race conditions* y *replay attacks* en el consumo atómico de `challenge_id` (`409 Conflict`). | Test concurrente de doble consumo (`201` + `409 Conflict`) en PostgreSQL real. |
| **`T-43`** *(Sprint 6)* | Cybersecurity + Backend | **`/grill-me`** + **`/boost`** | `Ninguno` *(Ed25519 + Open Badges 3.0)* | Garantiza rigor criptográfico (`ADR-0005`), firma verificable y umbral IKI síncrono `< 50 ms`. | Verificación criptográfica Ed25519 en `GET /v1/badges/{id}/verify` + rechazo anti-bot. |
| **`T-44`** *(Sprint 6)* | Frontend + Backend + ML | **`/teamwork`** + **`/browser`** | `github` *(opcional para revisión PR/CI)* | Paraleliza `apps/web`, `api-go` y `analytics-py` con cierre E2E visual del botón "Añadir a LinkedIn". | Flujo E2E completo de certificación + 5/5 jobs en GitHub Actions. |
| **Cierre** | Gobierno / SRE | **`/compact`** + **`/learn`** | `Ninguno` | Libera ventana de contexto al cerrar el sprint y persiste aprendizajes técnicos para Fase 3. | `validate-pm-docs.py` (`EXIT=0`) + `--check-drift` (`HEALTHY`). |

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-31 | Planificado | Apertura del Plan Operativo del Sprint 5 (`T-38`–`T-41`, Fase 2 — V1.1) bajo plantilla canónica de 7 columnas (`AGENTS.md v1.2.0`) e incorporación de la Sección 4: Guía de Comandos Antigravity por tarea. |
| `v1.1.0` | 2026-12-31 | Planificado | Adoptado estándar oficial de **Matriz de Ejecución Agéntica (6 columnas)** en Sección 4 (`AGENTS.md v1.2.1` + `V&V-5` en `validate-pm-docs.py`), incluyendo `Requiere Skill / Plugin` y `Verificación clave (V&V)`. |
| `v1.2.0` | 2026-12-31 | En progreso | **`T-38` completada (`✅ Hecho`):** `PubSubTelemetryPublisher` asíncrono (0 PII, REST v1), `pubsub-emulator` en Docker, `infra/gcp/pubsub.tf`, `6/6` Go tests y `6/6` E2E DB+Auth+Pub/Sub en verde. |
| `v1.2.1` | 2026-12-31 | En progreso | **Hardening GCP de `T-38` (`9684c82`):** caché de token OAuth2 Metadata Server (`expires_in - 60 s`) y reintentos acotados con backoff ante errores `5xx`/`429` (`8/8` Go tests + `6/6` E2E PASS). |
| `v1.3.0` | 2026-12-31 | En progreso | **`T-39` completada (`✅ Hecho`, `85ea55b`):** `services/analytics-py` hexagonal dual (`--once` / worker Docker), cálculo de bigramas `weak_key_profiles` (EMA `α=0.35`, filtro pausas `>2000 ms`), `weak_keys[]` en `api-go`, `4/4` `pytest` y `7/7` E2E en verde. |
| `v1.4.0` | 2026-12-31 | En progreso | **`T-40` completada (`✅ Hecho`, `2440509`):** curador diario `news_curator.py` (40–70 palabras NFC/ASCII + `capsule.schema.json`), `NewsPublisherPort` (Local / Cloud Storage CDN), pipe `--curate-stdin` y `7/7` `pytest` en verde. |
