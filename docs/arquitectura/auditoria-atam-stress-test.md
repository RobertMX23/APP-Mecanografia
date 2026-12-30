# Reporte de Auditoría (#3) — Stress Test ATAM, Trazabilidad Cruzada y Prueba de Reemplazo

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.0.0`  
**Estado:** `Baseline`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-30`  
**Metodología:** ATAM (*Architecture Tradeoff Analysis Method* — 3 escenarios hostiles), Auditoría de Trazabilidad Cruzada (*Zero-Orphan Audit*) y Prueba de Reemplazo Hexagonal (*Replaceability Test*).

---

## 1. Resumen Ejecutivo del Stress Test

| Prueba ejecutada | Resultado global | Hallazgos críticos (🔴) | Hallazgos medios/bajos (🟡) |
| :--- | :---: | :---: | :---: |
| **Escenario A:** *Offline* + Tecla muerta ISO + Doble Sync | 🟡 **Pasa con 2 ajustes** | 0 | 2 (Idempotencia en OpenAPI + orden FK en `merge-guest`) |
| **Escenario B:** Ataque de concurrencia (*race condition*) en `challenge_id` | 🟡 **Pasa con 1 ajuste** | 0 | 1 (Consumo atómico SQL + HTTP `409 Conflict`) |
| **Escenario C:** Caída de Pub/Sub o latencia 2 s en Cloud SQL | 🟢 **Pasa (1 ajuste menor)** | 0 | 1 (Documentar *exponential backoff* en `HttpSyncAdapter`) |
| **Auditoría Zero-Orphan (Contratos ↔ Diagramas)** | 🟡 **Pasa con 1 ajuste** | 0 | 1 (Falta `GET /v1/users/me/dashboard` de `#13 Dataflow`) |
| **Prueba de Reemplazo Hexagonal (TS → Rust/WASM, SolidJS → Tauri)** | 🟢 **Pasa 100%** | 0 | 0 |

**Veredicto:** **0 rupturas críticas (🔴).** La arquitectura soporta los 3 escenarios hostiles sin perder `< 16 ms` ni corromper datos; los **5 hallazgos menores (🟡)** son contratos finos fáciles de cerrar antes de Sprint 3 / Fase 2.

---

## 2. Tabla Estandarizada de Revisión por Archivo

| Archivo revisado | Versión | Prueba aplicada | Resultado | Hallazgo / Brecha detectada | Acción recomendada | Severidad |
| :--- | :---: | :--- | :---: | :--- | :--- | :---: |
| `docs/arquitectura/diagramas/contexto-sistema-c4-l1.md` | `v1.0.0` | Trazabilidad Cruzada | 🟢 **PASA** | Fronteras de actores y sistemas externos 100% alineadas con `ADR-0001`–`0005`. | Ninguna (solo actualizar ante cambios `MAJOR`). | — |
| `docs/arquitectura/diagramas/foundations-arquitectura-gcp.md` | `v1.0.0` | Escenario C (Falla GCP) | 🟢 **PASA** | Separación de 5 capas aísla completamente al cliente de caídas en Cloud SQL o Pub/Sub. | Ninguna. | — |
| `docs/arquitectura/diagramas/flujo-input-board-caret.md` | `v1.0.0` | Escenario A (*Offline* + ISO) | 🟢 **PASA** | `COMPOSING`, `NFC`, `Ctrl+Backspace` e `IndexedDB` operan 100% sin red y `< 16 ms`. | Validar los 9 casos borde en TDD (Tarea `1.6`). | — |
| `docs/arquitectura/diagramas/user-happy-path.md` | `v1.1.0` | Escenario A y B | 🟢 **PASA** | Merge condicional, `challenge_id` y puerta `integrity_score >= 0.85` coherentes tras corrección `v1.1.0`. | Ninguna. | — |
| `docs/arquitectura/diagramas/modelo-datos-erd.md` | `v1.0.2` | Zero-Orphan (`sync-architecture --check`) | 🟢 **PASA** | 8 tablas SQL + BigQuery 100% sincronizadas con `contracts/sql/001_init.sql`. | Mantener `--check` obligatorio en `.github/workflows/ci.yml`. | — |
| `docs/arquitectura/diagramas/dataflow-progreso-usuario.md` | `v1.0.0` | Zero-Orphan (Endpoints) | 🟡 **AJUSTE** | El nodo `DASH` referencia `"GET perfil y métricas"`, pero ese endpoint no existe aún en `openapi/v1.yaml`. | Declarar `GET /v1/users/me/dashboard` en `openapi/v1.yaml` e inventario. | 🟡 Media |
| `docs/arquitectura/diagramas/core-hexagonal-c4.md` | `v1.0.0` | Replaceability + Escenario C | 🟡 **AJUSTE** | Núcleo 100% reemplazable a Rust/WASM; falta explicitar *exponential backoff* en `HttpSyncAdapter`. | Implementar *exponential backoff + jitter* en `HttpSyncAdapter` (Sprint 3). | 🟡 Baja |
| `docs/arquitectura/diagramas/cicd-despliegue-gcp.md` | `v1.0.1` | Trazabilidad NFR-10 | 🟢 **PASA** | Quality Gates cubren `contracts/`, `packages/`, `apps/` y Canary rollback `> 1% 5xx`. | Materializar `.github/workflows/ci.yml` en Tarea `1.4`. | — |
| `docs/arquitectura/diagramas/seguridad-antifraude-iki.md` | `v1.0.0` | Escenario B (*Race Condition*) | 🟡 **AJUSTE** | Falta explicitar bloqueo atómico en SQL al consumir `challenge_id` en peticiones simultáneas. | Usar `UPDATE ... WHERE consumed_at IS NULL AND expires_at > NOW()` + `409 Conflict`. | 🟡 Media |
| `contracts/sql/001_init.sql` | `v1.0.1` | Escenario A (FK en `merge-guest`) | 🟡 **AJUSTE** | `typing_sessions.profile_id` es `NOT NULL FK`; si `merge-guest` inserta sesiones antes de crear `keyboard_profiles`, fallará por FK. | Garantizar transacción ACID en `api-go`: `UPSERT keyboard_profiles` antes de `INSERT typing_sessions ON CONFLICT DO NOTHING`. | 🟡 Media |
| `contracts/openapi/v1.yaml` | `v1.0.0` | Escenarios A, B y Zero-Orphan | 🟡 **AJUSTE** | Faltan: `GET /v1/users/me/dashboard`, respuesta `409 Conflict` en `/certifications/verify` y nota de idempotencia en `/sessions` y `/merge-guest`. | Actualizar `contracts/openapi/v1.yaml` a `v1.0.1` antes de Sprint 3. | 🟡 Media |
| `docs/arquitectura/adr/ADR-0001` a `ADR-0006` | `v1.0.0–1.0.1` | Consistencia global | 🟢 **PASA** | Los 6 ADRs son consistentes entre sí y con los NFRs (`ADR-0005` ya alineado en `v1.0.1`). | Ninguna. | — |

---

## 3. Conclusión y Decisión de Paso a Código
La arquitectura **superó el Stress Test ATAM sin ninguna falla estructural crítica**. Los 5 ajustes menores identificados (`GET /v1/users/me/dashboard`, `409 Conflict`, idempotencia en OpenAPI, orden de transacción en `merge-guest` y *exponential backoff*) son detalles de contrato de **Sprint 3 / Fase 2** y **no bloquean en absoluto el Sprint 1** (`.github/workflows/ci.yml`, `packages/keyboard-layouts` y `packages/typing-engine` con TDD).

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Baseline | Tercer double check (ATAM 3 escenarios hostiles, auditoría Zero-Orphan y prueba de reemplazo hexagonal). |
