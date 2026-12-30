# ADR-0003: Backend Polistack en GCP Cloud Run (Go para Core API + Python para Analítica e IA)

* **Status:** `Accepted`
* **Version:** `v1.0.0`
* **Authors:** `Roberto_Garcia / Equipo Arquitectura`
* **Date:** `2026-12-30`

## Context
El backend tiene dos cargas de trabajo con perfiles muy distintos:
1. **Plano transaccional y tiempo real:** Autenticación, fusión de sesiones *Guest*, guardado rápido de sesiones, entrega de *Ghosts*, emisión de Open Badges 3.0 y futuros WebSockets.
2. **Plano analítico y adaptativo:** Procesamiento por lotes/streaming de eventos IKI en BigQuery, cálculo de perfiles de teclas/bigramas débiles, curación diaria de noticias por tema y auditoría estadística antifraude.

## Requirements
* **Functional:** Exponer contratos OpenAPI v1 (`api-go`) y ejecutar pipelines adaptativos/analíticos (`analytics-py`).
* **Non-Functional:** Arranque en frío rápido en **Cloud Run** (`min-instances=0` en MVP para costo cercano a \$0), latencia API `< 300 ms` P95 y desacople total entre analítica pesada y experiencia del usuario.
* **Constraints:** Operación *serverless* sobre GCP sin administrar clústeres Kubernetes en etapas tempranas.

## Considered Options
1. **Monolito único en Node.js / TypeScript:**
   * *Pros:* Un solo lenguaje en todo el repo.
   * *Cons:* Menor eficiencia en analítica estadística/ML de bigramas y curación de texto frente al ecosistema Python, y mayor consumo de RAM que Go en Cloud Run.
2. **Monolito único en Python (FastAPI):**
   * *Pros:* Excelente para analítica e IA.
   * *Cons:* Mayor latencia de *cold start* y menor eficiencia de concurrencia/WebSockets frente a Go en Cloud Run.
3. **Polistack en Cloud Run: `services/api-go` (Go) + `services/analytics-py` (Python Cloud Run Jobs):**
   * *Pros:* Go ofrece binarios estáticos diminutos, *cold starts* en milisegundos y alta concurrencia; Python domina BigQuery, procesamiento de lenguaje (noticias) y modelos estadísticos antifraude IKI.
   * *Cons:* Requiere CI/CD con dos toolchains (`golangci-lint` y `ruff/mypy`) y contratos compartidos vía OpenAPI/JSON Schema.

## Decision
Adoptamos la **Opción 3**: arquitectura **polistack en GCP Cloud Run** con **`services/api-go` (Go)** para la API transaccional/tiempo real y **`services/analytics-py` (Python)** para Cloud Run Jobs de analítica, curación de noticias y auditoría antifraude.

### Rationale
Aprovecha las fortalezas nativas de cada lenguaje exactamente donde aporta mayor valor, siguiendo el principio de Google Cloud de servicios *stateless* desacoplados con escalado a cero en MVP.

## Consequences
* **Positive:** Costo mínimo en Cloud Run, baja latencia transaccional y máxima velocidad para iterar algoritmos adaptativos/IA en Python.
* **Negative / Trade-offs:** Mayor rigor necesario en pruebas de contrato (Contract-First) para mantener sincronizados Go y Python.
