# ADR-0003: Backend Polistack en GCP Cloud Run (Go para Core API + Python para Analítica e IA)

* **Proyecto:** `APP-Mecanografia`
* **Status:** `Accepted`
* **Version:** `v1.0.1`
* **Authors:** `Roberto_Garcia / Equipo Arquitectura`
* **Date:** `2026-12-30`

## Context
El backend tiene dos cargas de trabajo con perfiles muy distintos:
1. **Plano transaccional y tiempo real:** Autenticación, fusión ACID de sesiones *Guest* (`POST /v1/auth/merge-guest`), guardado idempotente de sesiones (`POST /v1/sessions`), Dashboard (`GET /v1/users/me/dashboard`), entrega de *Ghosts*, consumo atómico de `certification_challenges`, validación IKI síncrona determinista (`< 50 ms`) y emisión de Open Badges 3.0.
2. **Plano analítico y adaptativo (batch/cron):** Procesamiento en BigQuery de eventos `KEYSTROKE_EVENT_BQ`, cálculo de perfiles `weak_key_profiles`, curación diaria de noticias por tema y auditoría estadística profunda + recalibración de umbrales antifraude IKI.

## Requirements
* **Functional:** Exponer los 8 endpoints de `contracts/openapi/v1.yaml` (`v1.0.1`) en `api-go` y ejecutar pipelines adaptativos/analíticos en `analytics-py`.
* **Non-Functional:** Arranque en frío rápido en **Cloud Run** (`min-instances=0` en MVP — `NFR-09`), latencia API `< 300 ms` P95 (`NFR-03`), disponibilidad `99.5%` en MVP (`NFR-04`) y desacople total entre analítica pesada y experiencia del usuario.
* **Constraints:** Operación *serverless* sobre GCP sin administrar clústeres Kubernetes en etapas tempranas.

## Considered Options
1. **Monolito único en Node.js / TypeScript:**
   * *Pros:* Un solo lenguaje en todo el repo.
   * *Cons:* Menor eficiencia en analítica estadística/ML de bigramas y curación de texto frente al ecosistema Python, y mayor consumo de RAM que Go en Cloud Run.
2. **Monolito único en Python (FastAPI):**
   * *Pros:* Excelente para analítica e IA.
   * *Cons:* Mayor latencia de *cold start* y menor eficiencia de concurrencia/WebSockets frente a Go en Cloud Run.
3. **Polistack en Cloud Run: `services/api-go` (Go Cloud Run Service) + `services/analytics-py` (Python Cloud Run Jobs):**
   * *Pros:* Go ofrece binarios estáticos diminutos, *cold starts* en milisegundos, validación IKI síncrona en `< 50 ms` y alta concurrencia; Python domina BigQuery, curación de noticias y auditoría profunda IKI en batch.
   * *Cons:* Requiere CI/CD con dos toolchains (`golangci-lint` y `ruff/mypy`) y contratos compartidos vía `contracts/openapi/v1.yaml`.

## Decision
Adoptamos la **Opción 3**: arquitectura **polistack en GCP Cloud Run** con **`services/api-go` (Go)** para la API transaccional/tiempo real (incluyendo `TelemetryPublisherPort` para enchufar Pub/Sub en Fase 2) y **`services/analytics-py` (Python)** para Cloud Run Jobs de analítica, curación de noticias y auditoría profunda IKI (`ADR-0005 v1.0.2`).

### Rationale
Elimina cualquier dependencia síncrona entre un endpoint HTTP y un Cloud Run Job, aprovecha las fortalezas nativas de cada lenguaje y cumple `NFR-03`, `NFR-04` y `NFR-09`.

## Consequences
* **Positive:** Costo mínimo en Cloud Run, baja latencia transaccional (`< 50 ms` en certificación) y máxima velocidad para iterar algoritmos adaptativos/IA en Python.
* **Negative / Trade-offs:** Mayor rigor necesario en pruebas de contrato (`contracts/openapi/v1.yaml`) para mantener sincronizados Go y Python.

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Accepted | Decisión inicial de polistack Go (Cloud Run Service) + Python (Cloud Run Jobs). |
| `v1.0.1` | 2026-12-30 | Accepted | Alineado con `ADR-0005` (validación IKI síncrona en `api-go`, auditoría batch en `analytics-py`), `TelemetryPublisherPort` y `openapi/v1.yaml v1.0.1` (8 endpoints). |
