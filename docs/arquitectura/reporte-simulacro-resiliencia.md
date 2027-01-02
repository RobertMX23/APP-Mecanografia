# Reporte de Simulacro Local de Resiliencia, Carga, Backup/Restore y Sistema Inmune

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.0.1`  
**Estado:** `Baseline`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2027-01-02`  
**Release Auditado:** `v2.1.0` (`50/50` tareas · Etapa: `Alpha Completa`)  
**Guía de Agentes:** [AGENTS.md](../../AGENTS.md) (`v1.3.1`)  
**Referencias Relacionadas:** [nfrs-slos.md](./nfrs-slos.md) · [matriz-madurez-12-disciplinas.md](./matriz-madurez-12-disciplinas.md) · [engineering-playbook-runbook.md](../guias/engineering-playbook-runbook.md)

---

## 1. Propósito y Entorno del Simulacro
Poner a prueba empíricamente la solidez de `APP-Mecanografia` (`v2.1.0`) mediante **4 experimentos controlados** sobre el stack local Docker Compose (`6` contenedores: `web`, `api-go`, `postgres:16-alpine`, `firebase-auth`, `pubsub`, `analytics-py`) con **0 pérdida de datos** y limpieza verificada de registros efímeros.

---

## 2. Resumen Ejecutivo de Resultados

| # | Experimento | Estándar / NFR | Métrica Real Medida | Criterio PASS | Veredicto |
| :-: | :--- | :---: | :--- | :--- | :---: |
| **1** | **Ingeniería del Caos: Pub/Sub DOWN** | `ADR-0003` (OLTP vs. OLAP) | `5/5` `202 Accepted` · `P50 24.46 ms` · `P99 33.70 ms` · `5/5` persistidas en PostgreSQL · `0` errores `5xx` | `0` errores `5xx`, `< 50 ms`, persistencia SQL intacta | ✅ **PASS** |
| **2** | **Carga Concurrente (`200 reqs / 20 hilos`)** | `NFR-03` (`< 200 ms` P99) | `200/200` `2xx` (`0` `4xx`/`5xx`) en `0.411 s` · **`486.9 req/s`** · Global **`P99 134.99 ms`** | `P99 < 200 ms` y `0%` errores `5xx` | ✅ **PASS** |
| **3** | **Backup & Restore PostgreSQL aislado** | `NFR-06` (RPO/RTO) | `pg_dump` `207 ms` (`14.3 KB`) · `psql restore` `175 ms` · **Paridad `100%`** (`8/8` tablas del volumen) | Paridad `100%` y restore `< 10 s` | ✅ **PASS** *(con hallazgo real de schema drift)* |
| **4** | **Sabotaje al Sistema Inmune (CI)** | `ADR-0001` (`0-DOM`) | Comentario: `0` falsos positivos · Código ejecutable `window.location`: **bloqueado en `3.28 s` (`exit code 1`)** en `metrics.ts:85` · Recuperación `HEALTHY` | Bloqueo automático `exit code 1` y retorno a `HEALTHY` | ✅ **PASS** |

---

## 3. Detalle Técnico por Experimento

### 3.1 Experimento 1 — Ingeniería del Caos (Caída Total de Pub/Sub)
* **Procedimiento:** `docker stop app-mecanografia-pubsub` → envío de `5` sesiones autenticadas `POST /v1/sessions` → verificación directa en `typing_sessions` → `docker start app-mecanografia-pubsub`.
* **Resultados medidos:** `min 8.73 ms` · `P50 24.46 ms` · `P95 32.30 ms` · `P99 33.70 ms` · `max 34.05 ms` · `5/5` filas persistidas en PostgreSQL.
* **Conclusión:** El desacoplamiento asíncrono de `PubSubTelemetryPublisher` impide fallos en cascada; una caída de la capa analítica OLAP no degrada el *hot path* OLTP.

### 3.2 Experimento 2 — Prueba de Carga Concurrente (`200 peticiones / 20 hilos`)
* **Procedimiento:** `ThreadPoolExecutor(max_workers=20)` ejecutando `60` `GET /healthz`, `70` `GET /v1/users/me/dashboard` (JWT) y `70` `POST /v1/sessions` (JWT + escritura ACID + cola Pub/Sub), seguido de limpieza verificada (`usuarios efímeros restantes=0`).

| Endpoint | Peticiones | `2xx` | `4xx` / `5xx` | `min` | `P50` | `P95` | `P99` | `max` |
| :--- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| `GET /healthz` | `60` | `60` | `0 / 0` | `3.89 ms` | `8.40 ms` | `12.40 ms` | `15.98 ms` | `17.25 ms` |
| `GET /v1/users/me/dashboard` | `70` | `70` | `0 / 0` | `6.96 ms` | `45.51 ms` | `82.11 ms` | `85.60 ms` | `88.20 ms` |
| `POST /v1/sessions` | `70` | `70` | `0 / 0` | `11.22 ms` | `47.46 ms` | `102.83 ms` | `143.12 ms` | `143.68 ms` |
| **Global (20 hilos · `486.9 req/s`)** | **`200`** | **`200`** | **`0 / 0`** | **`3.89 ms`** | **`25.51 ms`** | **`88.25 ms`** | **`134.99 ms`** | **`143.68 ms`** |

* **Conclusión:** `api-go` + PostgreSQL 16 absorben casi **500 req/s** en local con `0` errores y `P99` de `134.99 ms` (**32.5% por debajo del techo `NFR-03 < 200 ms`**).

### 3.3 Experimento 3 — Backup & Restore PostgreSQL (`NFR-06`)
* **Procedimiento:** `pg_dump` de `app_mecanografia` (`207 ms`, `14,353 bytes`) → creación de base temporal aislada `app_mecanografia_restore_test` → `psql -v ON_ERROR_STOP=1` (`175 ms`) → comparación de conteos exactos por tabla → eliminación de base temporal y dump.
* **Paridad verificada (`100%`):** `certification_challenges (0)`, `content_capsules (6)`, `ghost_tracks (0)`, `keyboard_profiles (1)`, `skill_badges (0)`, `typing_sessions (1)`, `users (1)`, `weak_key_profiles (0)`.

### 3.4 Experimento 4 — Sabotaje al Sistema Inmune (Fitness Functions Semánticas)
* **Prueba de falsos positivos:** comentario `// chaos-sabotage-test: const _leak = window.location.href;` en `packages/typing-engine/src/metrics.ts` → `Semantic Fails: 0` (**sin falsas alarmas**).
* **Prueba de detección real:** línea ejecutable `export const _chaosDomLeak = () => window.location.href;` → `docs-server.py --check-drift --ci` **abortó con `exit code 1`** en `3.28 s` señalando `packages/typing-engine/src/metrics.ts:85`. Tras `git checkout`, volvió a `HEALTHY | Dirty: 0 | Drift: 0 | Semantic Fails: 0`.

---

## 4. Hallazgo Real Descubierto por el Simulacro (Brecha Confirmada)

> [!WARNING]
> **Hallazgo #1 — *Schema Drift* en volumen PostgreSQL persistente (`8` tablas activas vs. `10` tablas en `001_init.sql`):**
> El Experimento 3 reveló que el volumen local `pgdata` (creado en Sprint 3) contiene **8 tablas** y **no tiene todavía `organizations` ni `organization_members`** (agregadas en `T-49` dentro de [001_init.sql](../../contracts/sql/001_init.sql)).
> **Causa raíz:** `postgres:16-alpine` solo ejecuta `/docker-entrypoint-initdb.d/*.sql` al inicializar un volumen vacío; cambios posteriores al esquema no se aplican automáticamente sobre volúmenes existentes.
> **Acción correctiva ejecutada y pendiente:**
> 1. ✅ **Resuelto en local (`BUG-019`, commit `8e71b90`):** convertido [001_init.sql](../../contracts/sql/001_init.sql) a `v1.0.2` idempotente (`CREATE TABLE IF NOT EXISTS`), aplicado sobre `pgdata` sin pérdida de datos (`10/10` tablas activas) y blindado con el **Escenario 10 E2E** (paridad de esquema + Multi-Tenant RBAC `403` real) en `scripts/test-db-auth-flow.py` (`10/10` PASS).
> 2. ⏳ **Estructural (antes de `Beta Cerrada` / `FASE-C`):** adoptar migraciones incrementales versionadas (`golang-migrate` o `Atlas`) para cambios `ALTER TABLE` en producción, como se indicó en la Disciplina #5 de [matriz-madurez-12-disciplinas.md](./matriz-madurez-12-disciplinas.md).

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2027-01-02 | Baseline | Ejecución completa del primer Simulacro Local de Resiliencia (`v2.1.0`): 4/4 experimentos PASS (Caos Pub/Sub `P99 33.7 ms`, Carga `486.9 req/s` `P99 134.99 ms`, Backup/Restore `175 ms` paridad `100%`, Sabotaje `0-DOM` bloqueado en `3.28 s`) + documentación del Hallazgo #1 (*Schema Drift* en volumen persistente `pgdata`). |
| `v1.0.1` | 2027-01-02 | Baseline | Marcado el **Hallazgo #1** como resuelto en local (`BUG-019` / `8e71b90`: `001_init.sql v1.0.2` idempotente, `10/10` tablas sincronizadas sin pérdida de datos y `10/10` E2E PASS en `test-db-auth-flow.py`). |
