# Release Notes — `v1.0.0-mvp` (Cierre Fase 1 MVP)

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.0.0-mvp`  
**Estado:** `Baseline / Release Candidate`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-30`  
**Plan Maestro:** [plan-desarrollo-sprints.md](./plan-desarrollo-sprints.md) (`T-01`–`T-37` completadas — **100% Fase 1 MVP**)

---

## 1. Resumen Ejecutivo del Lanzamiento
`v1.0.0-mvp` entrega la plataforma completa de mecanografía **local-first (`< 16 ms`)**, **offline-first (`IndexedDB`)**, **Contract-First (`ADR-0006`)** y lista para despliegue **scale-to-zero en Google Cloud Platform (`NFR-09`)**:

1. **Núcleo Hexagonal Puro (0 DOM):**
   * `packages/keyboard-layouts`: geometrías exactas **`15.0u`** para **ANSI, ISO (`IntlBackslash`) y JIS**, layouts `es-LA`, `es-ES`, `en-US`, `colemak` y guía ergonómica por dedo.
   * `packages/typing-engine`: FSM en TypeScript con normalización Unicode NFC + ASCII (32–126), *dead keys*, preservación histórica de errores tras `Backspace` (`everErrored` → `CORRECTED` ámbar), `WPM Neto/Bruto`, `CPM`, `IKI` e integridad antifraude.
   * `packages/content-packs`: **Catálogo *Plug-and-Play* por archivos `.json`** (`contracts/schemas/capsule.schema.json`, 11 ejercicios en 6 tracks) + generador de **Texto Personalizado** y **Repaso de Errores**.
2. **Aplicación Web (`apps/web` — SolidJS + Vite):**
   * 6 vistas estilo *EdClub / 10FastFingers* con navegación lateral: **Inicio**, **Práctica (`< 16 ms`)**, **Biblioteca (+ *Custom Mode*)**, **Estadísticas**, **Medallas** y **Competencia**.
   * Cumplimiento **Material Design 3 + WCAG 2.1 AA**, 3 temas (**Oscuro / Claro / Terminal**), Mapa de Calor IKI y `HttpSyncAdapter` (*exponential backoff + jitter* + idempotencia).
3. **Backend Go (`services/api-go`) e Infraestructura GCP (`infra/gcp/`):**
   * REST v1 bajo **Google AIP-148**: `/healthz`, `GET /v1/capsules`, `GET /v1/users/me/dashboard`, `POST /v1/auth/merge-guest` (ACID) y `POST /v1/sessions` (`202 Accepted` idempotente) + `Dockerfile` distroless.
   * Terraform completo para **Cloud Run (`min_instance_count = 0`)**, **Cloud SQL PostgreSQL 16**, **Cloud Storage + Cloud CDN**, **Billing Budgets (`NFR-09`)** y **Cloud Monitoring SLOs/Alertas (`NFR-03`, `NFR-04`, `NFR-10`)**.
4. **Calidad y Verificación:**
   * Suite TDD Vitest (`24/24` tests), pruebas E2E Playwright (`apps/web/e2e/latency.spec.ts` y `offline-sync.spec.ts`), suite Go (`server_test.go`), `scripts/smoke-test-staging.py`, CI/CD en `.github/workflows/{ci,deploy-gcp}.yml` y 7 bugs (`BUG-001`–`BUG-007`) cerrados con trazabilidad IEEE 1044.

---

## 2. Próxima Fase (Post-MVP)
* **Fase 2 (V1.1 — Sprints 5–6, `T-38`–`T-44`):** `services/analytics-py`, Cloud Pub/Sub → BigQuery, curador diario de noticias, *Ghost Caret* y **Certificación LinkedIn (Open Badges 3.0 + Ed25519)**.

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0-mvp` | 2026-12-30 | Baseline | Publicación oficial del cierre de Fase 1 MVP (`T-01`–`T-37`, Sprints 1, 2, 2.5, 3, 3.5 y 4). |
