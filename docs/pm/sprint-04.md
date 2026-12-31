# Plan de Sprint 4 — Cierre MVP: E2E `< 16 ms`, *Offline-First*, SLOs y Release `v1.0.0-mvp`

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.1.1`  
**Estado:** `Completado`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-31`  
**Plan Maestro:** [plan-desarrollo-sprints.md](./plan-desarrollo-sprints.md) (`T-33`–`T-37`)  
**Guía de Agentes:** [AGENTS.md](../../AGENTS.md) (`v1.2.0`)  
**Referencias:** [nfrs-slos.md](../arquitectura/nfrs-slos.md) · [cicd-despliegue-gcp.md](../arquitectura/diagramas/cicd-despliegue-gcp.md) · [auditoria-atam-stress-test.md](../arquitectura/auditoria-atam-stress-test.md)  
**Fase:** Fase 1 (Cierre MVP — 🟢 `v1.0.0-mvp`)

---

## 1. Objetivo del Sprint
Validar de extremo a extremo el presupuesto de latencia **`NFR-01` (`< 16 ms P99`)** y la resiliencia **`NFR-05` (*offline-first* en `IndexedDB`)** mediante **Playwright**, provisionar el **pipeline CD a GCP (`dev`/`staging`)**, definir **Cloud Monitoring SLOs/Alertas** en Terraform (`infra/gcp/monitoring.tf`), entregar el **smoke test HTTP** y cerrar oficialmente el MVP con el tag **`v1.0.0-mvp`**.

---

## 2. Tablero de Tareas del Sprint 4

| # | IDs Plan Maestro | Etiqueta | Bloque | Tareas concretas | Estado | Criterio de Aceptación (*Definition of Done*) |
| :-: | :---: | :--- | :--- | :--- | :---: | :--- |
| **4.1** | `T-33` | `[test]` | **E2E Latencia `< 16 ms P99` (`NFR-01`)** | Configurar Playwright (`apps/web/playwright.config.ts`) + `apps/web/e2e/latency.spec.ts` midiendo `keydown → paint` P99 a ritmo rápido, navegación por las 6 vistas y estado `CORRECTED` ámbar. | ✅ Hecho | Suite E2E ejecutable y automatizada en CI (`e2e-playwright` job). |
| **4.2** | `T-34` | `[test]` | **E2E *Offline-First* (`NFR-05`)** | Crear `apps/web/e2e/offline-sync.spec.ts`: simular modo `offline`, completar cápsula, recargar y verificar persistencia en `IndexedDB` + *Custom Mode* sin red. | ✅ Hecho | Persistencia local 100% cubierta sin conexión. |
| **4.3** | `T-35` | `[scaffold/chore]` | **CD GCP (`dev` / `staging`)** | Crear `.github/workflows/deploy-gcp.yml` (Artifact Registry, Cloud Run `min-instances=0`, Cloud Storage/CDN para `apps/web/dist`) y ampliar `.github/workflows/ci.yml`. | ✅ Hecho | Pipeline CD listo para credenciales WIF de GCP. |
| **4.4** | `T-36` | `[audit/validate]` | **Cloud Monitoring SLOs y Alertas** | Crear `infra/gcp/monitoring.tf` (alertas `NFR-02`, `NFR-03`, `NFR-04`, `NFR-10` + dashboard Cloud Run / Cloud SQL) validado con `terraform fmt -check`. | ✅ Hecho | `terraform -chdir=infra/gcp fmt -check` en verde. |
| **4.5** | `T-37` | `[docs]` `[audit/validate]` | **Smoke Test + Release `v1.0.0-mvp`** | Crear `scripts/smoke-test-staging.py`, `docs/pm/release-v1.0.0-mvp.md`, cerrar `sprint-04.md` y `plan-desarrollo-sprints.md` (`37/50`) y publicar tag **`v1.0.0-mvp`**. | ✅ Hecho | Todos los Quality Gates locales en verde y tag `v1.0.0-mvp` publicado en `origin`. |

---

## 3. Evidencia de Verificación y Cierre
* `npm run typecheck` → **0 errores** en los 4 workspaces.
* `npm test` (`vitest run`, con `vitest.config.ts` excluyendo `e2e/`) → **5 archivos / 24 tests pasados (`44 ms`)**.
* `npm run build:web` (`vite build`) → **OK en `559 ms`** (`JS: 23.82 kB gzip`, `CSS: 3.42 kB gzip`).
* `terraform -chdir=infra/gcp fmt -check` → **OK (`Terraform v1.16.6`, incluye `monitoring.tf`)**.
* `.\.venv\Scripts\python.exe -m py_compile scripts/smoke-test-staging.py` → **OK**.
* `.\.venv\Scripts\python.exe scripts/sync-architecture.py --check` → **OK (8 tablas SQL + BigQuery)**.
* **Commits de cierre en `origin/main`:** `20fa492` (Sprint 4 `T-33`–`T-37`: Playwright E2E, `deploy-gcp.yml`, `monitoring.tf`, `smoke-test-staging.py`, `release-v1.0.0-mvp.md` y tag `v1.0.0-mvp`).

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | En progreso | Apertura del plan operativo del Sprint 4 (`T-33`–`T-37`, cierre MVP `v1.0.0-mvp`) bajo `AGENTS.md v1.1.1`. |
| `v1.1.0` | 2026-12-30 | Completado | Sprint 4 cerrado al 100% (`T-33`–`T-37`): Playwright E2E, `deploy-gcp.yml`, `monitoring.tf`, `smoke-test-staging.py`, `release-v1.0.0-mvp.md` y tag **`v1.0.0-mvp`**. |
| `v1.1.1` | 2026-12-31 | Completado | Homologación V&V (`validate-pm-docs.py`): unificada columna `IDs Plan Maestro`, agregados commits SHA de cierre (`20fa492`) y referencia a `AGENTS.md v1.2.0`. |
