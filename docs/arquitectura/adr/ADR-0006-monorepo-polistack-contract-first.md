# ADR-0006: Estructura de Monorepo Polistack, Contract-First y Living Documentation

* **Proyecto:** `APP-Mecanografia`
* **Status:** `Accepted`
* **Version:** `v1.0.1`
* **Authors:** `Roberto_Garcia / Equipo Arquitectura`
* **Date:** `2026-12-30`

## Context
Al combinar múltiples lenguajes y runtimes (**TypeScript/SolidJS** en frontend, **TypeScript → Rust/WASM** en el núcleo, **Go** en la API core, **Python** en analítica y **Terraform** en GCP), existe un riesgo alto de desincronización de tipos, rutas, esquemas SQL y diagramas de arquitectura (*schema & doc drift*) si se dividen en múltiples repositorios sin una fuente única de contratos ni sincronización automatizada.

## Requirements
* **Functional:** Soportar desarrollo coordinado del núcleo hexagonal, paquetes de contenido *offline* (`content-packs`), app web, microservicios polistack, gestión de sprints (`docs/pm/`) e infraestructura IaC.
* **Non-Functional:** Validación automática de contratos (OpenAPI v1, JSON Schema, SQL) y sincronía *Code → Diagrama* en CI desde el Sprint 1 (`scripts/sync-architecture.py --check`), trazabilidad completa en Git (SWEBOK SCM) y exclusión limpia de artefactos temporales locales en `.gitignore`.
* **Constraints:** Equipo inicial pequeño (1–2 ingenieros); el setup del monorepo debe mantenerse simple (npm workspaces + scripts Python sin dependencias externas).

## Considered Options
1. **Polyrepo (un repositorio por cada servicio y paquete):**
   * *Pros:* Aislamiento total de despliegues.
   * *Cons:* Fricción enorme al evolucionar contratos DTO/API entre `apps/web`, `api-go` y `analytics-py`; duplicación de CI y documentación.
2. **Monorepo Polistack con `contracts/`, Living Documentation (`scripts/`) y separación estricta por capas:**
   * *Pros:* Contratos atómicos (`contracts/openapi/v1.yaml`, `contracts/schemas/`, `contracts/sql/001_init.sql`), ERD auto-sincronizado desde SQL con SemVer automático (`sync-architecture.py`), Hub local de arquitectura (`docs-server.py`) y PRs consistentes de extremo a extremo.
   * *Cons:* Requiere filtros por ruta en CI y disciplina de límites entre carpetas.

## Decision
Adoptamos la **Opción 2**: un **Monorepo Polistack Contract-First + Living Documentation** con las raíces:
* `.github/workflows/` (Quality Gates SWEBOK + `sync-architecture.py --check`),
* `contracts/` (`openapi/v1.yaml`, `schemas/`, `sql/001_init.sql`),
* `packages/` (`keyboard-layouts`, `typing-engine`, `content-packs`),
* `apps/web/` (SolidJS SPA/PWA),
* `services/` (`api-go`, `analytics-py`),
* `infra/gcp/` (Terraform),
* `docs/` (Hub, Visor ELK Ortogonal, Inventario, Lector, `pm/sprint-*.md`, `arquitectura/adr/`, `estandar-diagramas.md`, `nfrs-slos.md`),
* `scripts/` (`docs-server.py`, `sync-architecture.py`),
* `.gitignore` excluyendo artefactos temporales/locales (`.devtools/`, `.docs-cache/`, `tmp-diagrams/`).

### Rationale
Garantiza cero *schema/doc drift*, refactoring atómico entre cliente y backend, y alineación directa con las 5 capas de `foundations-arquitectura-gcp.md` y el estándar visual `estandar-diagramas.md`.

## Consequences
* **Positive:** Contratos y diagramas siempre vivos y verificados en CI, onboarding instantáneo con el Hub local y trazabilidad SWEBOK completa.
* **Negative / Trade-offs:** El workflow de CI debe usar filtros por ruta (*path filters*) para no reconstruir Go o Python cuando solo cambia `docs/` o `apps/web/`.

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Accepted | Definición inicial del monorepo polistack Contract-First. |
| `v1.0.1` | 2026-12-30 | Accepted | Incorporación de *Living Documentation* (`sync-architecture.py`), `docs/pm/`, `estandar-diagramas.md` y reglas de `.gitignore` local. |
