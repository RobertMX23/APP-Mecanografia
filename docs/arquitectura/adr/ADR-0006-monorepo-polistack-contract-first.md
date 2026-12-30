# ADR-0006: Estructura de Monorepo Polistack y Gobernanza Contract-First (`contracts/`, `packages/`, `apps/`, `services/`)

* **Status:** `Accepted`
* **Version:** `v1.0.0`
* **Authors:** `Roberto_Garcia / Equipo Arquitectura`
* **Date:** `2026-12-30`

## Context
Al combinar múltiples lenguajes y runtimes (**TypeScript/SolidJS** en frontend, **TypeScript → Rust/WASM** en el núcleo, **Go** en la API core, **Python** en analítica y **Terraform** en GCP), existe un riesgo alto de desincronización de tipos, rutas y esquemas entre servicios (*schema drift*) si se dividen en múltiples repositorios sin una fuente única de contratos.

## Requirements
* **Functional:** Soportar desarrollo coordinado del núcleo hexagonal, paquetes de contenido *offline* (`content-packs`), app web, microservicios polistack e infraestructura IaC.
* **Non-Functional:** Validación automática de contratos (OpenAPI v1, JSON Schema, SQL) en CI desde el Sprint 1 y trazabilidad completa en un solo historial Git (SWEBOK SCM).
* **Constraints:** Equipo inicial pequeño (1–2 ingenieros); el setup del monorepo debe mantenerse simple (sin sobrecarga innecesaria de tooling).

## Considered Options
1. **Polyrepo (un repositorio por cada servicio y paquete):**
   * *Pros:* Aislamiento total de despliegues.
   * *Cons:* Fricción enorme al evolucionar contratos DTO/API entre `apps/web`, `api-go` y `analytics-py`; duplicación de CI y documentación.
2. **Monorepo Polistack con carpeta dedicada `contracts/` y separación estricta por capas:**
   * *Pros:* Contratos atómicos (`contracts/openapi/v1.yaml`, `contracts/schemas/`, `contracts/sql/001_init.sql`), PRs consistentes de extremo a extremo, fácil onboarding y CI selectivo por ruta.
   * *Cons:* Requiere reglas claras de límites entre carpetas para evitar acoplamientos indebidos.

## Decision
Adoptamos la **Opción 2**: un **Monorepo Polistack Contract-First** con las raíces:
* `.github/workflows/` (Quality Gates SWEBOK),
* `contracts/` (OpenAPI v1, JSON Schemas, migraciones SQL),
* `packages/` (`keyboard-layouts`, `typing-engine`, `content-packs`),
* `apps/web/` (SolidJS SPA/PWA),
* `services/` (`api-go`, `analytics-py`),
* `infra/gcp/` (Terraform),
* `docs/` y `scripts/`.

### Rationale
Garantiza que ningún servicio avance con contratos desactualizados y permite ejecutar pruebas de contrato y TDD en un solo pipeline de CI desde el Sprint 1.

## Consequences
* **Positive:** Cero *schema drift*, refactoring atómico entre cliente y backend, y alineación directa con la arquitectura de 5 capas (`foundations-arquitectura-gcp.md`).
* **Negative / Trade-offs:** El workflow de CI debe usar filtros por ruta (*path filters*) para no reconstruir Go o Python cuando solo cambia `docs/` o `apps/web/`.
