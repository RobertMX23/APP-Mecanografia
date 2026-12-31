# Requisitos No Funcionales (NFRs), SLIs y SLOs (Google Cloud Architecture Framework & SRE)

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.0.2`  
**Estado:** `Baseline`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-31`  
**Referencia:** Google Cloud Architecture Framework & Google SRE Workbook (SLI / SLO / Error Budget).

---

## 1. Matriz de NFRs por Pilar de Google Cloud

| Pilar GCP | ID | Requisito No Funcional (NFR) | SLI (Indicador medible) | SLO (Objetivo SMART — Ventana 30 días) | Error Budget | Instrumentación |
| :--- | :---: | :--- | :--- | :--- | :---: | :--- |
| **Performance Optimization** | `NFR-01` | Respuesta instantánea de teclado sin *input lag* ni efecto ráfaga. | Tiempo `keydown → DOM paint` medido en cliente (`performance.now()`). | **99% (P99) `< 16 ms`** (60–120 FPS). | 1% de frames | Métricas de rendimiento cliente + E2E Playwright |
| **Performance Optimization** | `NFR-02` | Carga rápida de Landing y cápsulas de texto globales. | TTFB + LCP de assets y `/v1/capsules` vía Cloud CDN. | **95% (P95) LCP `< 1.5 s`** y API `/v1/capsules < 100 ms`. | 5% | Cloud Monitoring (Load Balancer / CDN) |
| **Performance Optimization** | `NFR-03` | Respuesta ágil en endpoints transaccionales de `api-go`. | Latencia de `POST /v1/sessions`, `/merge-guest`, `/users/me/dashboard` y `/certifications/verify`. | **95% (P95) `< 300 ms`** (validación IKI síncrona `< 50 ms`, idempotencia ACID). | 5% | Cloud Run Metrics + Cloud Trace |
| **Reliability** | `NFR-04` | Disponibilidad de la API core alineada a etapa MVP (sin sobre-ingeniería). | `(Peticiones HTTP 2xx/3xx ÷ Total válidas) × 100`. | **99.5%** en MVP → **99.9%** en Fase 3. | 0.5% (~3.6 h/mes en MVP) | Cloud Monitoring SLO Dashboard |
| **Reliability** | `NFR-05` | Continuidad total sin internet (*offline-first*). | `% de sesiones completadas sin red` sincronizadas tras reconexión. | **100%** persistencia local en IndexedDB sin pérdida de sesiones. | 0% pérdida local | Pruebas E2E offline + SyncWorker |
| **Reliability** | `NFR-06` | Recuperación ante desastres de base de datos transaccional. | Backups automatizados de Cloud SQL (PITR). | **RPO `< 15 min`**, **RTO `< 1 hora`** en Producción. | N/A | Cloud SQL Automated Backups |
| **Security & Integrity** | `NFR-07` | Integridad antifraude en certificaciones LinkedIn. | `% de SkillBadges` emitidos con validación IKI síncrona + consumo atómico de `challenge_id` + Ed25519. | **100%** con `integrity_score >= 0.85` y `409 Conflict` ante *race conditions* (`ADR-0005 v1.0.2`). | 0% fraude conocido | `api-go` + BigQuery Audit Log |
| **Security & Integrity** | `NFR-08` | Protección de secretos y privacidad de datos. | Secretos almacenados en GCP Secret Manager; cero PII en URLs públicas. | **0 secretos** en código/Git; **0 emails/keystrokes** en `/verify`. | 0% | Secret Scan en CI + IAM Least Privilege |
| **Cost Optimization** | `NFR-09` | Control estricto de costos en etapa MVP y escala gradual. | Gasto mensual en GCP Billing vs. presupuesto asignado. | Cloud Run `min-instances=0` en MVP; alertas automáticas al **50%, 80% y 100%** del presupuesto. | Presupuesto mensual | GCP Cloud Billing Budgets |
| **Operational Excellence** | `NFR-10` | Despliegues seguros y reversibles. | Tasa de errores 5xx durante despliegue Canary (10% tráfico). | Rollback automático en Cloud Run si **5xx > 1%** durante 5 min. | 1% en Canary | Cloud Build + Cloud Monitoring Alerts |

---

## 2. Política de Error Budget (Google SRE)
* **Error Budget saludable (`> 25%` restante):** Se mantiene velocidad normal de entrega de features del roadmap (Océanos Azules).
* **Error Budget agotado (`0%` restante en ventana de 30 días):** Se pausan features no críticos y el siguiente sprint se dedica exclusivamente a estabilidad, latencia o deuda técnica.

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Baseline | Definición inicial de 10 NFRs, SLIs, SLOs y política de Error Budget bajo Google Cloud Architecture Framework. |
| `v1.0.1` | 2026-12-30 | Baseline | Alineado con `openapi/v1.yaml v1.0.1`, `ADR-0005 v1.0.2` (IKI `< 50 ms`, consumo atómico `409 Conflict`) y cierre ATAM. |
| `v1.0.2` | 2026-12-31 | Baseline | Sincronizado con `infra/gcp/pubsub.tf` (`504f5c6`, `T-38`) y cierre de Fase 2 `v1.1.0` (`NFR-07`/`NFR-08` verificados en E2E `9/9`). |
