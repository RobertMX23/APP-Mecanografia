# Engineering Playbook, Runbook & Cookbook (`KB-001`+)

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.16.3`  
**Estado:** `Baseline`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2027-01-02`  
**Guía de Agentes (Handbook):** [AGENTS.md](../../AGENTS.md) (`v1.3.1`)  
**Propósito:** Libro vivo e incremental organizado en **3 capas estándar de la industria (Diátaxis / Google SRE)**: **Bloque A (Runbook Operativo)**, **Bloque B (Playbook Cronológico End-to-End 0→7)** y **Bloque C (Cookbook de Recetas Trianguladas `KB-XXX`: 3 fuentes oficiales + aplicación real con SHA)**.

---

## Bloque A — Runbook Operativo Local (Stack Equivalente a GCP 1:1)

> **Regla de entorno aislado:** Todo corre dentro de `C:\Users\Rober\projects\app-MECANOGRAFIA` usando `.venv\` (Python 3.13), `node_modules\` (Node/npm) y Docker Compose.

### 1.1 Mapa de Servicios y Puertos Locales
| Puerto / URL | Servicio Local | Equivalente en GCP |
| :--- | :--- | :--- |
| `http://localhost:3000/` | `app-mecanografia-web` (Nginx + SolidJS dist) | Cloud Storage + Cloud CDN |
| `http://localhost:8080/docs/` | `scripts/docs-server.py` (Hub + Visor ELK + Drift Monitor) | Portal interno Docs-as-Code |
| `http://localhost:8081/healthz` | `app-mecanografia-api-go` (Go 1.27 distroless `14 MB`) | Cloud Run (`min-instances=0`) |
| `http://localhost:4000/auth` | `app-mecanografia-firebase-auth` (UI + API `:9099`, volumen `firebase_data`) | GCP Identity Platform |
| `localhost:5432` | `app-mecanografia-postgres` (`postgres:16-alpine`, volumen `pgdata`) | Cloud SQL PostgreSQL 16 |
| `http://localhost:8085/` | `app-mecanografia-pubsub` (Cloud Pub/Sub Emulator) | Cloud Pub/Sub |
| *(worker)* | `app-mecanografia-analytics-py` (Python 3.13 + `psycopg`, volumen `olap_data`) | Cloud Run Jobs + BigQuery |

### 1.2 Comandos Esenciales (PowerShell 5.1)
```powershell
# 1. Levantar todo el stack local equivalente a GCP
docker compose up -d

# 2. Reconstruir solo api-go o web tras cambios
docker compose up -d --build api-go web

# 2b. Sincronizar esquema SQL idempotente sobre pgdata existente sin borrar datos (BUG-019)
Get-Content contracts/sql/001_init.sql -Raw | docker exec -i app-mecanografia-postgres psql -U app_user -d app_mecanografia -v ON_ERROR_STOP=1

# 2c. Reset limpio de tablas de progreso en PostgreSQL local (conserva content_capsules y Firebase Auth)
.\.venv\Scripts\python.exe scripts/reset-local-db.py
```

> [!NOTE]
> **Lesson Learned (`LL-001` — *Split-Brain Identity* `firebase_data` ↔ `pgdata`):** Los volúmenes `firebase_data` (IdP) y `pgdata` (OLTP `public.users`) forman un **par acoplado**. Si se reinicia o re-siembra el emulador de Auth generando un nuevo `localId` mientras sobrevive una fila vieja en `public.users` con el mismo correo, `POST /v1/sessions` devolverá `400` por colisión `UNIQUE(email)`. Regla operativa: si se recrea un usuario en local, limpiar su fila huérfana en `users` (o reiniciar ambos volúmenes con `docker compose down -v`); en producción (`FASE-C`), liberar/anonimizar `email` al ejecutar borrado de cuenta (GDPR).

### 1.3 Comandos de Verificación Local
```powershell

# 3. Levantar el Hub de Documentación + Visor ELK + Monitor de Drift (puerto 8080)
.\.venv\Scripts\python.exe scripts/docs-server.py --port 8080

# 4. Batería completa de verificación V&V local
npm run typecheck
npm test
docker run --rm -v "${PWD}\services\api-go:/src" -w /src golang:1.27-alpine sh -c "go vet ./... && go test -v ./..."
.\.venv\Scripts\python.exe scripts/test-db-auth-flow.py
.\.venv\Scripts\python.exe scripts/sync-architecture.py --check
.\.venv\Scripts\python.exe scripts/validate-pm-docs.py
.\.venv\Scripts\python.exe scripts/docs-server.py --check-drift
```

---

## Bloque B — Playbook Cronológico End-to-End (De Cero a Producción: Etapas 0 → 7)

> **Propósito:** Blueprint repetible que muestra la cronología real para llevar un sistema desde los ADRs iniciales hasta la operación en producción, mapeando cada etapa a su futuro *Book* y a las recetas `KB-XXX` del Cookbook.

```mermaid
%%{init: {'flowchart': {'defaultRenderer': 'elk', 'curve': 'orthogonal'}}}%%
flowchart LR
    E0["Etapa 0: Descubrimiento y ADRs (C4, NFRs, ATAM)"] --> E1["Etapa 1: Contratos, Gobierno y CI (Contract-First)"]
    E1 --> E2["Etapa 2: Core Hexagonal Puro (0 DOM + TDD)"]
    E2 --> E3["Etapa 3: Producto Local-First y UX/UI (< 16 ms)"]
    E3 --> E4["Etapa 4: Backend API, OLTP ACID y Zero-Trust"]
    E4 --> E5["Etapa 5: Paridad Docker, Terraform IaC y E2E"]
    E5 --> E6["Etapa 6: Event-Driven, Data Pipelines y ML"]
    E6 --> E7["Etapa 7: Hardening, SRE y Operación Prod"]
```

| Etapa | Book / Fase Cronológica | Qué se decide y construye en esta etapa | Materialización en `APP-Mecanografia` | Recetas `KB` |
| :-: | :--- | :--- | :--- | :---: |
| **0** | **Descubrimiento y Arquitectura Base** | Análisis exploratorio, diagramas C4 (`L1`–`L3`), **ADRs inmutables** (`ADR-0001`..`0006`), SLOs/NFRs y auditoría ATAM/STRIDE. | `docs/arquitectura/` (`arch-v1.0.0`), `nfrs-slos.md`, `auditoria-atam-stress-test.md` | `KB-006` |
| **1** | **Contratos, Gobierno y CI Base** | **Contract-First** (`SQL`, `OpenAPI`, `JSON Schema`), monorepo, `AGENTS.md` (Handbook), Living Docs (`SQL ↔ ERD`) y CI inicial. | `contracts/`, `AGENTS.md`, `sync-architecture.py`, `validate-pm-docs.py`, `ci.yml` *(Sprint 1)* | `KB-004`, `KB-006`, `KB-008` |
| **2** | **Núcleo de Dominio Puro (Hexagonal + TDD)** | Lógica de dominio con **0 dependencias de DOM/framework**, puertos e interfaces y suite TDD de casos borde. | `packages/keyboard-layouts`, `packages/typing-engine` *(Sprint 1)* | `KB-007` |
| **3** | **Producto Local-First y UX/UI** | Sistema de diseño (Material 3 / WCAG AA), SPA reactiva `< 16 ms`, `IndexedDB` y catálogo plug-and-play `.json`. | `apps/web/`, `packages/content-packs/`, `estandar-ui-ux.md` *(Sprints 2, 2.5 y 3.5)* | `KB-007` |
| **4** | **Backend API, OLTP ACID y Seguridad** | API REST (Google AIP-148), transacciones ACID e idempotencia (`PostgreSQL`), Zero-Trust JWT, RBAC y privacidad (`401`). | `services/api-go`, `001_init.sql`, `entitlements.ts`, `AuthModal.tsx` *(Sprint 3 + `BUG-011`/`012`)* | `KB-002`, `KB-003` |
| **5** | **Paridad Local-Nube, IaC y E2E** | Stack local Docker equivalente 1:1 a GCP, Terraform IaC (`min-instances=0`, FinOps), E2E Playwright y CD (`dev`/`staging`). | `docker-compose.yml`, `infra/gcp/*.tf`, `apps/web/e2e/`, `deploy-gcp.yml` *(Sprint 4 — `v1.0.0-mvp`)* | `KB-004`, `KB-005` |
| **6** | **Event-Driven, Data Pipelines y ML** | Desacoplamiento asíncrono (`Pub/Sub → BigQuery`), `analytics-py`, curación diaria, *Ghost* y certificación Ed25519. | `pubsub_telemetry.go`, `pubsub.tf`, `sprint-05.md` *(Fase 2: `T-38` ✅ → `T-39`..`T-44`)* | `KB-001` |
| **7** | **Hardening, SRE y Operación en Producción** | Caché OAuth2, reintentos con *backoff*, dashboards SLOs/alertas, *smoke tests* y gestión de defectos (`IEEE 1044`). | `pubsub_telemetry.go` (`9684c82`), `monitoring.tf`, `registro-bugs-fixes.md` (`BUG-001`..`014`) | `KB-001`, `KB-006` |

### 2.1 Ciclo de Vida de Lanzamiento de Producto (*Release Lifecycle & Exit Gates*: Pre-Alpha → GA)

> **Regla de gobierno:** El ciclo de vida de producto vive aquí (política reutilizable) y su estado vigente se refleja en `AGENTS.md` y `plan-desarrollo-sprints.md` — **no** en un ADR, porque los ADRs son inmutables y las etapas de producto evolucionan con cada promoción.

| Etapa | Definición estándar de industria | *Exit Gate* obligatorio para pasar a la siguiente etapa | Estado en `APP-Mecanografia` |
| :--- | :--- | :--- | :---: |
| **Pre-Alpha** | Prototipos, diseño, ADRs y pruebas de concepto sin flujo completo. | Contratos (`SQL`, `OpenAPI`, `JSON Schema`), núcleo hexagonal y primer flujo E2E local en verde. | ✅ **Superada** |
| **Alpha (Interna / *Feature-Complete*)** | Funcionalidad completa construida y probada por el equipo en entorno local/dev. | `FASE-A` (DevSecOps: `gitleaks`, `trivy`, `axe-core`, `wasm-opt`) + `FASE-C` (deploy real en GCP con HTTPS y aislamiento RLS) en verde. | 🟢 **ACTUAL (`v2.1.0` · `50/50`)** |
| **Beta Cerrada (*Closed Beta*)** | Desplegada en nube real (**GCP**) con un grupo controlado de usuarios externos (5–50 testers). | Telemetría real estable, 0 bugs críticos/altos abiertos, presupuesto FinOps validado y *feedback* UX integrado. | ⏳ **Siguiente gate (`Fases A + C`)** |
| **Beta Abierta (*Open Beta*)** | Registro abierto al público con pruebas de carga reales (`k6`) y observabilidad *OpenTelemetry*. | Cumplimiento sostenido de `NFR-01`/`NFR-03`/`NFR-09` bajo carga real y pruebas de backup/restore PITR (`NFR-06`). | ⚪ Pendiente |
| **Release Candidate (`RC`)** | Código congelado (*feature freeze*), solo parches críticos de estabilidad o seguridad. | 7–14 días sin incidentes P0/P1 ni regresiones en CI/CD y Canary `10%` validado (`NFR-10`). | ⚪ Pendiente |
| **GA (*General Availability* / Producción)** | Producto oficial en el mercado con SLOs, Error Budgets SRE y operación continua. | Evolución continua + MLOps Nivel 1 → 2 (`FASE-D`). | ⚪ Pendiente |

---

## Bloque C — Cookbook de Ingeniería (`KB-001` – `KB-022`)

> **Regla de escalamiento a *Books* independientes:** Cuando una etapa/disciplina supere **5 recetas `KB-XXX`** (o el Cookbook supere 15 recetas totales), se extrae a `docs/guias/books/<disciplina>.md` manteniendo este índice como tabla maestra.

| ID | Etapa | Disciplina | Tema Teórico | Commit SHA |
| :-: | :-: | :--- | :--- | :---: |
| **`KB-001`** | `6 · 7` | Cloud + Backend + Data Pipeline | Event-Driven Architecture (EDA), Caché OAuth2 y Backoff Resiliente | `504f5c6`, `9684c82` |
| **`KB-002`** | `4` | Database (OLTP) | Integridad Referencial, Transacciones ACID e Idempotencia | `219dce0`, `6812490` |
| **`KB-003`** | `4` | Cybersecurity + Frontend | Gestión de Sesiones JWT (`401`), Aislamiento de Privacidad e Hidratación | `1408af8`, `34e1e0d` |
| **`KB-004`** | `1 · 5` | DevOps + FinOps (CI/CD) | Pipelines Declarativos Seguros y Control de Costos en GitHub Actions | `10d9d85`, `74e25e8` |
| **`KB-005`** | `5` | QA + E2E Testing | Simulación de Teclado Internacional (ISO/IME) y Selectores Estrictos | `20fa492`, `74e25e8` |
| **`KB-006`** | `0 · 1 · 7` | Architecture + Governance | Living Documentation, TDD Documental (V&V) y Detección de Drift Git | `1cd3284`, `06a884c` |
| **`KB-007`** | `2 · 3` | UX/UI + Ergonomía | Contraste WCAG 2.1 AA, Geometría Física `15.0u` y Feedback de Errores | `d307091`, `83e3f45`, `214d010` |
| **`KB-008`** | `1` | Agent Ops + PM | Ingeniería Agéntica Estructurada (*Context Engineering* y Playbooks) | `15a7b24`, `32179df` |
| **`KB-009`** | `6` | Data Pipeline + ML | Agregación Incremental de Bigramas (EMA), Filtro de Outliers y Pub/Sub `:pull` | `85ea55b` |
| **`KB-010`** | `6` | Data Pipeline + Contenido | Curación de Texto Unicode NFC/ASCII, Pipes `stdin→stdout` y Publicación CDN | `2440509` |
| **`KB-011`** | `3 · 6` | Frontend + UX/UI | Ghost Caret GPU (`translate3d` en `rAF`, `0` re-renders) + Búsqueda Binaria `O(log N)` | `f1f39c2` |
| **`KB-012`** | `4 · 6` | Database + Cybersecurity | Consumo Atómico SQL (`UPDATE ... RETURNING`) contra *Race Conditions* (`409 Conflict`) | `ce0e8df` |

---

### Recetas Trianguladas (`KB-001` – `KB-008`)

### `KB-001` — Mensajería Asíncrona Event-Driven, Caché OAuth2 y Backoff en Cloud Run
* **Disciplina:** Cloud Engineering + Backend + Data Pipeline
* **Tema teórico:** *Event-Driven Architecture (EDA), Asynchronous Decoupling & Resilient Retries*
* **Triangulación de 3 fuentes oficiales:**
  1. **Documentación Oficial (Web):** Google Cloud Pub/Sub Publisher & REST API (https://cloud.google.com/pubsub/docs/publisher) y Service Identity / Metadata Server en Cloud Run (https://cloud.google.com/run/docs/securing/service-identity).
  2. **Libro de Referencia:** *Designing Data-Intensive Applications* — Martin Kleppmann (O'Reilly, Cap. 11 *Stream Processing*) y *Site Reliability Engineering* — Google SRE Book (Cap. 22 *Addressing Cascading Failures*, https://sre.google/sre-book/table-of-contents/).
  3. **Curso / Laboratorio Práctico:** Google Cloud Skills Boost — *Pub/Sub: Qwik Start* y ruta *Preparing for Google Cloud Certification: Cloud Developer* (https://www.cloudskillsboost.google/).
* **Aplicación en `APP-Mecanografia`:**
  * Implementado en [pubsub_telemetry.go](../../services/api-go/internal/adapters/pubsub_telemetry.go) detrás de `TelemetryPublisherPort` usando stdlib Go REST v1 (imagen distroless `14 MB`, 0 SDKs gRPC pesados).
  * Cola acotada no bloqueante (`POST /v1/sessions` en `9.4–11.5 ms`), caché OAuth2 (`expires_in - 60 s`), 2 reintentos con backoff ante `5xx`/`429` y `0` PII (`NFR-08`).
  * **Evidencia V&V:** `8/8` tests Go (`-race` en CI) + `6/6` E2E contra `pubsub-emulator:8085` · Commits `504f5c6`, `9684c82`.

---

### `KB-002` — Integridad Referencial, Transacciones ACID e Idempotencia en OLTP
* **Disciplina:** Database Engineering (OLTP) + Backend
* **Tema teórico:** *ACID Transactions, Foreign Key Ordering & Idempotent Ingestion*
* **Triangulación de 3 fuentes oficiales:**
  1. **Documentación Oficial (Web):** PostgreSQL 16 Documentation — *Transactions* y *INSERT ... ON CONFLICT* (https://www.postgresql.org/docs/16/sql-insert.html) y Google Cloud SQL Best Practices (https://cloud.google.com/sql/docs/postgres/best-practices).
  2. **Libro de Referencia:** *Database Internals* — Alex Petrov (O'Reilly) y *Designing Data-Intensive Applications* — Martin Kleppmann (Cap. 7 *Transactions*).
  3. **Curso / Laboratorio Práctico:** Coursera / University of Michigan — *PostgreSQL for Everybody* y Google Cloud Skills Boost — *Cloud SQL for PostgreSQL: Qwik Start* (https://www.cloudskillsboost.google/).
* **Aplicación en `APP-Mecanografia`:**
  * En `POST /v1/auth/merge-guest` ([postgres.go](../../services/api-go/internal/repo/postgres.go)), se ejecuta `UPSERT keyboard_profiles` **antes** de `INSERT typing_sessions ON CONFLICT (session_id) DO NOTHING` dentro de una sola transacción ACID.
  * Al limpiar datos de prueba (`test-db-auth-flow.py`), se eliminan primero `typing_sessions` antes de `users` respetando la FK `typing_sessions_profile_id_fkey` de [001_init.sql](../../contracts/sql/001_init.sql).
  * **Evidencia V&V:** `scripts/test-db-auth-flow.py` (`[PASS 2/5]` ACID y `[PASS 3/5]` Idempotencia) · Commits `219dce0`, `6812490`.

---

### `KB-003` — Manejo de Expiración JWT (`401`), Aislamiento Local y Rehidratación desde BD
* **Disciplina:** Cybersecurity + Frontend Engineering (Local-First)
* **Tema teórico:** *Zero-Trust Token Lifecycle, Client Cache Invalidation & Local-First Hydration*
* **Triangulación de 3 fuentes oficiales:**
  1. **Documentación Oficial (Web):** Google Cloud Identity Platform / Firebase Auth ID Tokens (https://firebase.google.com/docs/auth/admin/verify-id-tokens) y OWASP Session Management Cheat Sheet (https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html).
  2. **Libro de Referencia:** *Building Secure and Reliable Systems* — Heather Adkins et al., Google (O'Reilly, https://sre.google/books/building-secure-reliable-systems/).
  3. **Curso / Laboratorio Práctico:** Google Cloud Skills Boost — *Securing Applications on Google Cloud* y Coursera — *Google Cybersecurity Professional Certificate* (https://www.coursera.org/professional-certificates/google-cybersecurity).
* **Aplicación en `APP-Mecanografia`:**
  * Al cerrar sesión (`BUG-011`), `clearLocalSessions()` limpia `IndexedDB` para evitar fugas entre usuarios en el mismo navegador (`NFR-08`).
  * Al iniciar sesión (`BUG-012`), `GET /v1/users/me/dashboard` devuelve `recent_sessions[]` desde PostgreSQL para hidratar **Estadísticas** e **Inicio**; ante un `401`, `handleSessionExpired()` elimina sesiones "fantasma" y abre `AuthModal`.
  * **Evidencia V&V:** `BUG-011` (`1408af8`), `BUG-012` (`34e1e0d`) + `scripts/test-db-auth-flow.py` (`[PASS 1/5]`, `[PASS 4/5]`, `[PASS 5/6]`).

---

### `KB-004` — Pipelines CI/CD Seguros y FinOps en GitHub Actions
* **Disciplina:** Cloud Engineering & DevOps (FinOps / CI/CD)
* **Tema teórico:** *Continuous Integration Quality Gates, Secret Scoping & Pipeline FinOps*
* **Triangulación de 3 fuentes oficiales:**
  1. **Documentación Oficial (Web):** GitHub Actions Expressions & Contexts (`secrets` vs `env` en `if:`) (https://docs.github.com/en/actions/writing-workflows/choosing-what-your-workflow-does/evaluate-expressions-in-workflows-and-actions) y Google Cloud Workload Identity Federation (https://cloud.google.com/iam/docs/workload-identity-federation).
  2. **Libro de Referencia:** *Continuous Delivery* — Jez Humble & David Farley (Addison-Wesley).
  3. **Curso / Laboratorio Práctico:** Google Cloud Skills Boost — *Implementing CI/CD Pipelines on Google Cloud* y GitHub Skills — *Automate workflows with GitHub Actions* (https://skills.github.com/).
* **Aplicación en `APP-Mecanografia`:**
  * En [deploy-gcp.yml](../../.github/workflows/deploy-gcp.yml) (`BUG-014`), los secretos se proyectan en `env:` del job para usar `if: ${{ env.GCP_WIF_PROVIDER != '' }}` sin errores de sintaxis.
  * En [ci.yml](../../.github/workflows/ci.yml), `validate-pm-docs.py` se ejecuta en `0.2 s` dentro del job existente `living-docs-and-contracts` (`fetch-depth: 0`) con costo extra de `0` minutos.
  * **Evidencia V&V:** GitHub Actions 5/5 jobs en verde (`RUN 52994765478`, `RUN 52999877637`) · Commits `10d9d85`, `74e25e8`.

---

### `KB-005` — Pruebas E2E Deterministas con Teclado Internacional (ISO/Unicode) en Playwright
* **Disciplina:** QA, SRE & Observability
* **Tema teórico:** *Browser Input Event Pipeline (`keydown` vs `insertText`) & Strict Locator Discipline*
* **Triangulación de 3 fuentes oficiales:**
  1. **Documentación Oficial (Web):** Playwright Keyboard API (`keyboard.type` vs `insertText`) y Strict Mode Locators (https://playwright.dev/docs/api/class-keyboard) y MDN `KeyboardEvent.code` vs `KeyboardEvent.key` (https://developer.mozilla.org/en-US/docs/Web/API/KeyboardEvent/code).
  2. **Libro de Referencia:** *Software Engineering at Google* — Titus Winters, Tom Manshreck & Hyrum Wright (O'Reilly, Cap. 11–14 *Testing*, https://abseil.io/resources/swe-book).
  3. **Curso / Laboratorio Práctico:** Test Automation University — *Introduction to Playwright* y Google Codelabs — *Web Performance & Testing* (https://codelabs.developers.google.com/).
* **Aplicación en `APP-Mecanografia`:**
  * En [offline-sync.spec.ts](../../apps/web/e2e/offline-sync.spec.ts) (`BUG-014`), se reemplaza `keyboard.type("...ñ...")` por despacho explícito de `KeyboardEvent("keydown", { key: "ñ", code: "Semicolon" })` y selectores estrictos únicos para validar `NFR-01` y `NFR-05` en Linux headless.
  * **Evidencia V&V:** `e2e-playwright` job en verde en GitHub Actions · Commits `20fa492`, `74e25e8`.

---

### `KB-006` — Living Documentation, TDD Documental (V&V) y Detección de Drift Git
* **Disciplina:** Architecture & Governance (Docs-as-Code)
* **Tema teórico:** *Docs-as-Code, Architectural Fitness Functions & Conflict Resolution via Git Recency*
* **Triangulación de 3 fuentes oficiales:**
  1. **Documentación Oficial (Web):** Google Architecture Decision Records (ADRs) Guide (https://cloud.google.com/architecture/architecture-decision-records) y Google AIP-148 Standard Fields (https://google.aip.dev/148).
  2. **Libro de Referencia:** *Building Evolutionary Architectures* — Neal Ford, Rebecca Parsons & Patrick Kua (O'Reilly — *Fitness Functions*).
  3. **Curso / Laboratorio Práctico:** Google Cloud Architecture Center — *Cloud Architecture Framework* (https://cloud.google.com/architecture/framework) y Coursera — *Software Architecture* (University of Alberta).
* **Aplicación en `APP-Mecanografia`:**
  * [sync-architecture.py](../../scripts/sync-architecture.py) regenera el ERD desde `001_init.sql`; [validate-pm-docs.py](../../scripts/validate-pm-docs.py) verifica 7 columnas, SHAs reales vía `git cat-file` y coherencia PM (`22 errores → 0 errores`, `BUG-013`); [docs-server.py](../../scripts/docs-server.py) expone un Monitor de Drift en tiempo real con 7 reglas.
  * **Evidencia V&V:** `HEALTHY | Dirty: 0 | Drift: 0 | Bug SHAs: 0` · Commits `1cd3284`, `06a884c`.

---

### `KB-007` — Ergonomía Visual, Contraste WCAG 2.1 AA y Trazabilidad de Errores al Teclear
* **Disciplina:** UX / UI Engineering & Design Systems
* **Tema teórico:** *Perceptual Accessibility (WCAG 2.1 AA), Visual Hierarchy & Motor Learning Feedback*
* **Triangulación de 3 fuentes oficiales:**
  1. **Documentación Oficial (Web):** Google Material Design 3 — *Color & Typography* (https://m3.material.io/) y W3C WCAG 2.1 AA — *1.4.1 Use of Color & 1.4.3 Contrast* (https://www.w3.org/WAI/WCAG21/quickref/).
  2. **Libro de Referencia:** *Don't Make Me Think* — Steve Krug (New Riders) y *The Design of Everyday Things* — Don Norman (Basic Books).
  3. **Curso / Laboratorio Práctico:** Coursera — *Google UX Design Professional Certificate* (https://www.coursera.org/professional-certificates/google-ux-design) y Google Web.dev — *Learn Accessibility* (https://web.dev/learn/accessibility).
* **Aplicación en `APP-Mecanografia`:**
  * Teclado físico estandarizado a `15.0u` exactos (ANSI/ISO/JIS, `BUG-003`), preservación de errores corregidos en ámbar con `everErrored` (`BUG-005`), `border-bottom` uniforme evitando `skip-ink` en descendentes (`BUG-006`) y delimitadores en `--purple` (`BUG-007`).
  * **Evidencia V&V:** [estandar-ui-ux.md](../arquitectura/estandar-ui-ux.md) (`v1.0.8`) + `29/29` Vitest · Commits `d307091`, `83e3f45`, `214d010`.

---

### `KB-008` — Ingeniería Agéntica Estructurada (*Context Engineering* y Playbooks)
* **Disciplina:** Product Management + Agent Ops
* **Tema teórico:** *Context Engineering, Spec-Driven Development & Role-Scoped Agent Workflows*
* **Triangulación de 3 fuentes oficiales:**
  1. **Documentación Oficial (Web):** Google Cloud — *Prompt Design & Agentic Workflows* (https://cloud.google.com/vertex-ai/generative-ai/docs/learn/prompts/introduction-prompt-design) y Google SRE — *Managing Technical Debt & Documentation*.
  2. **Libro de Referencia:** *Software Engineering at Google* — Titus Winters et al. (Cap. 10 *Documentation* y Cap. 19 *Critique / Code Review*).
  3. **Curso / Laboratorio Práctico:** DeepLearning.AI / Coursera — *Agentic AI & Multi-Agent Workflows* (https://www.deeplearning.ai/courses/) y Google Cloud Skills Boost — *Introduction to Generative AI Learning Path*.
* **Aplicación en `APP-Mecanografia`:**
  * Estándar de 2 tablas acopladas por `ID` en `sprint-05+` (`Sección 2`: 7 cols Scrum/DoD + `Sección 4`: Matriz de Ejecución Agéntica de 6 cols con Disciplina, Comando `/`, Skill/Plugin y V&V), validado por `V&V-5` en [validate-pm-docs.py](../../scripts/validate-pm-docs.py) y diagnosticado en [diagnostico-context-engine.md](../arquitectura/diagnostico-context-engine.md).
  * **Evidencia V&V:** `AGENTS.md v1.2.1` + `sprint-05.md v1.2.1` + `validate-pm-docs.py` (`EXIT=0`) · Commits `32179df`, `15a7b24`.

---

### `KB-009` — Agregación Incremental de Bigramas (EMA), Filtro de Outliers y Pub/Sub `:pull`
* **Disciplina:** Data Pipeline (OLAP → OLTP) + Machine Learning Adaptativo
* **Tema teórico:** *Exponential Moving Average (EMA) Streaming Aggregation, Outlier Trimming & Pull-Subscription Semantics*
* **Triangulación de 3 fuentes oficiales:**
  1. **Documentación Oficial (Web):** Google Cloud Pub/Sub Pull Subscriptions (`returnImmediately` y Ack Deadlines) (https://cloud.google.com/pubsub/docs/pull) y BigQuery Streaming `insertAll` REST API (https://cloud.google.com/bigquery/docs/streaming-data-into-bigquery).
  2. **Libro de Referencia:** *Streaming Systems* — Tyler Akidau, Slava Chernyak & Reuven Lax, Google (O'Reilly) y *Designing Data-Intensive Applications* — Martin Kleppmann (Cap. 11).
  3. **Curso / Laboratorio Práctico:** Google Cloud Skills Boost — *Serverless Data Processing with Dataflow / Pub/Sub & BigQuery* (https://www.cloudskillsboost.google/) y Coursera — *Data Engineering on Google Cloud*.
* **Aplicación en `APP-Mecanografia`:**
  * Implementado en [services/analytics-py](../../services/analytics-py/README.md) (`bigram_analyzer.py`, `adapters_pubsub.py`, `adapters_postgres.py`, `adapters_olap.py`) con paridad 1:1 de `to_deterministic_uuid` frente a `api-go`, filtro de pausas `> 2000 ms`, EMA (`α = 0.35`) en `weak_key_profiles` y `"returnImmediately": true` para evitar bloqueos de *long-polling* en colas vacías.
  * **Evidencia V&V:** `4/4` `pytest` + `7/7` E2E (`POST /v1/sessions → Pub/Sub → analytics-py → PostgreSQL → Dashboard`) · Commit `85ea55b`.

---

### `KB-010` — Curación de Texto Unicode NFC/ASCII, Pipes `stdin → stdout` y Publicación Cloud CDN
* **Disciplina:** Data Pipeline + Content Engineering
* **Tema teórico:** *Unicode Canonical Normalization (UAX #15 NFC), UNIX `stdio` Filter Composition & Edge Caching*
* **Triangulación de 3 fuentes oficiales:**
  1. **Documentación Oficial (Web):** Unicode Standard Annex #15 — *Normalization Forms (NFC/NFKD)* (https://unicode.org/reports/tr15/) y Google Cloud Storage JSON Upload API + Cache-Control CDN (https://cloud.google.com/storage/docs/uploading-objects).
  2. **Libro de Referencia:** *The Pragmatic Programmer* — David Thomas & Andrew Hunt (Addison-Wesley — *The Power of Plain Text & Shell Pipes*) y *The Art of UNIX Programming* — Eric S. Raymond.
  3. **Curso / Laboratorio Práctico:** Google Cloud Skills Boost — *Cloud Storage & Cloud CDN: Qwik Start* (https://www.cloudskillsboost.google/) y Coursera — *Python for Everybody* (XML/RSS & Text Processing).
* **Aplicación en `APP-Mecanografia`:**
  * Implementado en [news_curator.py](../../services/analytics-py/src/analytics_py/news_curator.py) y [adapters_cdn.py](../../services/analytics-py/src/analytics_py/adapters_cdn.py): parseo RSS/Atom con stdlib, limpieza HTML/URL/emojis, normalización NFC/ASCII, recorte exacto 40–70 palabras validado contra `capsule.schema.json` y modo `--curate-stdin` (`stdin → stdout`) para composición UNIX.
  * **Evidencia V&V:** `7/7` `pytest` (incluyendo test real de pipe `stdin → stdout`) · Commit `2440509`.

---

### `KB-011` — Ghost Caret GPU (`translate3d` en `requestAnimationFrame`) y Búsqueda Binaria `O(log N)`
* **Disciplina:** Frontend Engineering (Local-First) + UX/UI Performance
* **Tema teórico:** *Compositor-Only Animations (`transform: translate3d`), Zero-Re-Render `rAF` Loops & Binary Search Playback*
* **Triangulación de 3 fuentes oficiales:**
  1. **Documentación Oficial (Web):** Google Web.dev — *Rendering Performance & Stick to Compositor-Only Properties* (https://web.dev/articles/stick-to-compositor-only-properties-and-manage-layer-count) y MDN `window.requestAnimationFrame` (https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame).
  2. **Libro de Referencia:** *High Performance Browser Networking* — Ilya Grigorik, Google (O'Reilly, https://hpbn.co/) y *Introduction to Algorithms (CLRS)* (Binary Search `O(log N)`).
  3. **Curso / Laboratorio Práctico:** Udacity / Google — *Browser Rendering Optimization (60 FPS)* y Google Web.dev — *Learn Performance* (https://web.dev/learn/performance).
* **Aplicación en `APP-Mecanografia`:**
  * [ghost.ts](../../packages/typing-engine/src/ghost.ts) implementa grabación y `sampleGhostCaretIndex` en `O(log N)` con cero asignaciones; [TypingBoard.tsx](../../apps/web/src/components/TypingBoard.tsx) anima el 2.º caret directamente en `requestAnimationFrame` con `translate3d` sin disparar señales de SolidJS (`0` ms añadidos al budget `NFR-01 < 16 ms`).
  * **Evidencia V&V:** `31/31` Vitest + `9/9` Go tests (`GET /v1/ghosts/{capsuleId}`) + `vite build` (`34.46 kB` gzip) · Commit `f1f39c2`.

---

### `KB-012` — Consumo Atómico SQL (`UPDATE ... RETURNING`) contra *Race Conditions* y *Replay Attacks* (`409 Conflict`)
* **Disciplina:** Database Engineering (OLTP) + Cybersecurity & Anti-Cheat
* **Tema teórico:** *Compare-And-Swap (CAS) in SQL, Single-Use Nonce Challenges & TOCTOU Prevention*
* **Triangulación de 3 fuentes oficiales:**
  1. **Documentación Oficial (Web):** PostgreSQL 16 — *Concurrency Control & Row-Level Locks (`UPDATE ... RETURNING`)* (https://www.postgresql.org/docs/16/explicit-locking.html) y RFC 9110 — *HTTP 409 Conflict* (https://httpwg.org/specs/rfc9110.html#status.409).
  2. **Libro de Referencia:** *Designing Data-Intensive Applications* — Martin Kleppmann (Cap. 7 *Preventing Lost Updates — Atomic Write Operations*) y *Building Secure and Reliable Systems* (Google).
  3. **Curso / Laboratorio Práctico:** OWASP Top 10 / PortSwigger Web Security Academy — *Race Conditions & Single-Use Token Labs* (https://portswigger.net/web-security/race-conditions).
* **Aplicación en `APP-Mecanografia`:**
  * En [postgres.go](../../services/api-go/internal/repo/postgres.go) y [sql_contract.go](../../services/api-go/internal/repo/sql_contract.go), nunca se hace `SELECT` + `UPDATE` separado (vulnerable a TOCTOU); se ejecuta un único `UPDATE certification_challenges SET consumed_at = NOW() WHERE challenge_id = $1 AND user_id = $2 AND consumed_at IS NULL AND expires_at > NOW() RETURNING capsule_id::text;` devolviendo `409 Conflict` si 0 filas fueron afectadas.
  * **Evidencia V&V:** `10/10` tests Go (10 goroutines concurrentes → `1×200 OK` + `9×409 Conflict`) + `8/8` E2E PostgreSQL real · Commit `ce0e8df`.

---

### `KB-013` — Firma Ed25519 (Open Badges 3.0), JSON Canónico sobre PostgreSQL `JSONB` y Anti-Bot IKI Síncrono (`< 50 ms`)
* **Disciplina:** Cybersecurity & Cryptography + Backend Engineering (`api-go`)
* **Tema teórico:** *EdDSA (RFC 8032 Ed25519), W3C Verifiable Credentials / Open Badges 3.0, JSON Canonicalization over `JSONB` & Zero-Trust Biometric Cadence Checks*
* **Triangulación de 3 fuentes oficiales:**
  1. **Documentación Oficial (Web):** IETF RFC 8032 — *Edwards-Curve Digital Signature Algorithm (EdDSA / Ed25519)* (https://datatracker.ietf.org/doc/html/rfc8032), Go stdlib `crypto/ed25519` (https://pkg.go.dev/crypto/ed25519) y 1EdTech — *Open Badges v3.0 / W3C Verifiable Credentials* (https://www.imsglobal.org/spec/ob/v3p0/).
  2. **Libro de Referencia:** *Real-World Cryptography* — David Wong (Manning, Cap. 7 *Signatures & Ed25519*) y *Serious Cryptography* — Jean-Philippe Aumasson (No Starch Press).
  3. **Curso / Laboratorio Práctico:** Stanford Online / Coursera — *Cryptography I* (Dan Boneh) y Google Cloud Skills Boost — *Manage Secrets with Secret Manager on Cloud Run*.
* **Aplicación en `APP-Mecanografia`:**
  * [certifier.go](../../services/api-go/internal/cert/certifier.go) valida cadencia humana síncrona en `< 1 ms` (`avg_iki >= 25 ms`, `stddev_iki >= 8 ms` anti-macro, timestamps monótonos, `accuracy >= 95%`, `integrity >= 0.85`), firma la credencial Open Badges 3.0 con `crypto/ed25519` (llave de `BADGE_ED25519_PRIVATE_KEY` en Secret Manager o semilla determinista en dev local) y aplica `canonicalizeJSON` (`Unmarshal → Marshal`) antes de firmar y antes de verificar, evitando que el reformateo de espacios/orden de llaves de PostgreSQL `JSONB::text` rompa la firma.
  * **Evidencia V&V:** `13/13` tests Go (`cert` + `httpapi`: firma, manipulación detectada, anti-bot `422`) + `9/9` E2E PostgreSQL real (`verified: true`, `0` PII en `GET /v1/badges/{id}/verify`) · Commit `a58fb9c`.

---

### `KB-014` — Integración LinkedIn *Add-to-Profile* (Open Badges 3.0) y Auditoría Estadística Batch IKI (`NFR-07`)
* **Disciplina:** Frontend Engineering + Cybersecurity / Anti-Cheat Analytics (`analytics-py`)
* **Tema teórico:** *Verifiable Credential Distribution (LinkedIn Certification Deep-Links) & Offline Statistical Anomaly Detection (Coefficient of Variation & Interval Repetition)*
* **Triangulación de 3 fuentes oficiales:**
  1. **Documentación Oficial (Web):** LinkedIn Developers — *Add to Profile Certifications URL Spec* (https://addtoprofile.linkedin.com/) y 1EdTech — *Open Badges 3.0 Verification Guide* (https://www.imsglobal.org/spec/ob/v3p0/).
  2. **Libro de Referencia:** *Practical Statistics for Data Scientists* — Peter Bruce & Andrew Bruce (O'Reilly, Cap. 1 *Variability & Dispersion Metrics*) y *Keystroke Dynamics Biometrics* (IEEE / NIST SP 800-63B).
  3. **Curso / Laboratorio Práctico:** Google Cloud Skills Boost — *Serverless Data Processing with Cloud Run Jobs & BigQuery* y Coursera — *Statistics with Python Specialization*.
* **Aplicación en `APP-Mecanografia`:**
  * [linkedin.ts](../../apps/web/src/utils/linkedin.ts) y [BadgesView.tsx](../../apps/web/src/views/BadgesView.tsx) generan enlaces `https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&...` con `certId`, `certUrl` y `0` PII; en paralelo, [iki_auditor.py](../../services/analytics-py/src/analytics_py/iki_auditor.py) ejecuta auditoría batch sobre telemetría OLAP (`--audit-iki` / `--audit-stdin`) evaluando coeficiente de variación (`cv`), razón de intervalos idénticos y detección de macros/bots superhumanos.
  * **Evidencia V&V:** `34/34` Vitest + `13/13` Go + `10/10` pytest + `9/9` E2E PostgreSQL real + release tag **`v1.1.0`** · Commit `9aeb477`.

---

### `KB-015` — *Architectural Fitness Functions* y Detección Semántica de Drift (`OpenAPI ↔ Código ↔ EnvVars ↔ 0-DOM`)
* **Disciplina:** Software Architecture Governance + DevOps / CI-CD
* **Tema teórico:** *Evolutionary Architecture Fitness Functions, Contract-First Static Verification & Zero-False-Positive CI Gates*
* **Triangulación de 3 fuentes oficiales:**
  1. **Documentación Oficial (Web):** OpenAPI Specification 3.1.0 (https://spec.openapis.org/oas/v3.1.0) y GitHub Actions — *Status Checks & Workflow Quality Gates* (https://docs.github.com/en/actions).
  2. **Libro de Referencia:** *Building Evolutionary Architectures* — Neal Ford, Rebecca Parsons & Patrick Kua (O'Reilly, Cap. 2 *Fitness Functions*) y *Software Architecture: The Hard Parts* (O'Reilly).
  3. **Curso / Laboratorio Práctico:** Google Cloud Skills Boost — *Implementing DevOps Workflows in Google Cloud* y ThoughtWorks Technology Radar — *Architectural Fitness Functions*.
* **Aplicación en `APP-Mecanografia`:**
  * [docs-server.py](../../scripts/docs-server.py) eleva el monitor de drift de meros timestamps Git a **5 Fitness Functions Semánticas** (`--check-drift --ci` integrado en [.github/workflows/ci.yml](../../.github/workflows/ci.yml)): paridad exacta de rutas `server.go ↔ contracts/openapi/v1.yaml ↔ inventario`, cobertura `100%` de `os.Getenv`/`os.getenv`, verificación `0-DOM` en el núcleo hexagonal (`ADR-0001`), auto-descubrimiento de módulos huérfanos en `packages|services|apps|infra/*` y validación PM (`validate-pm-docs.py`).
  * **Evidencia V&V:** `docs-server.py --check-drift --ci` (`EXIT=0`, `10/10` rutas Go=OpenAPI=Inventario, `11/11` env vars, `0` referencias DOM, `100%` módulos cubiertos) y `HEALTHY` en Hub `:8080`.

---

### `KB-016` — Game Loop Puro Desacoplado de Canvas 2D HiDPI (60 FPS), Mecánica SRS e Inyección `weak_key_profiles`
* **Disciplina:** Frontend Engineering + Game Loop Architecture (`ADR-0002`)
* **Tema teórico:** *Headless Deterministic Game State Simulation, HiDPI `devicePixelRatio` Canvas 2D Rendering & Spaced Repetition (SRS) Adaptive Practice*
* **Triangulación de 3 fuentes oficiales:**
  1. **Documentación Oficial (Web):** MDN — *Optimizing Canvas (`devicePixelRatio` & `requestAnimationFrame`)* (https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas).
  2. **Libro de Referencia:** *Game Programming Patterns* — Robert Nystrom (Cap. *Game Loop* & *Update Method*, https://gameprogrammingpatterns.com/game-loop.html).
  3. **Curso / Laboratorio Práctico:** Google Web.dev — *Animations & 60 FPS Performance* y Harvard CS50G — *Introduction to Game Development*.
* **Aplicación en `APP-Mecanografia`:**
  * [arcade-engine.ts](../../apps/web/src/arcade/arcade-engine.ts) implementa el estado del juego (`WordTris`/`CodeTris`, targeting del bloque más bajo, cola **SRS** para reinyectar bloques fallados e inyección ponderada de `weak_key_profiles` desde `analytics-py`) 100% puro y determinista (inyectando `randomFn`), permitiendo testearlo en `5 ms` con Vitest sin DOM; [ArcadeView.tsx](../../apps/web/src/views/ArcadeView.tsx) solo proyecta el snapshot en Canvas 2D HiDPI a 60 FPS.
  * **Evidencia V&V:** `37/37` Vitest (`3/3` `arcade-engine.test.ts`), `tsc --noEmit`, `vite build` (`44.33 kB` gzip) · Commit `0b90610`.

---

### `KB-017` — Port del Núcleo Hexagonal a Rust → WebAssembly (`wasm-bindgen`) Compilado 100% en Docker
* **Disciplina:** Systems Engineering (Rust/WASM) + Hexagonal Architecture (`ADR-0001`)
* **Tema teórico:** *Dual Crate Compilation (`cdylib` + `rlib`), `wasm-bindgen` ABI Pinning, Zero-GC Client Compute & Static CDN Distribution*
* **Triangulación de 3 fuentes oficiales:**
  1. **Documentación Oficial (Web):** Rust and WebAssembly Book — *wasm-bindgen Guide* (https://rustwasm.github.io/wasm-bindgen/) y MDN — *WebAssembly Concepts* (https://developer.mozilla.org/en-US/docs/WebAssembly).
  2. **Libro de Referencia:** *Programming Rust* — Jim Blandy, Jason Orendorff & Leonora Tindall (O'Reilly) y *Programming WebAssembly with Rust* — Kevin Hoffman (Pragmatic Bookshelf).
  3. **Curso / Laboratorio Práctico:** Rustlings / Official Rust Book (https://doc.rust-lang.org/book/) y Google Chrome Developers — *WebAssembly Performance & Caching on CDN*.
* **Aplicación en `APP-Mecanografia`:**
  * [packages/typing-engine-wasm](../../packages/typing-engine-wasm) compila el mismo núcleo puro en Rust (`src/engine.rs`, `0` DOM) como `rlib` (para `cargo test` y Tauri `T-48`) y como `cdylib` → `.wasm` (`319 KB`) usando `Dockerfile.build` (`rust:1.83-slim`, pin exacto `wasm-bindgen = "=0.2.99"` y `unicode-segmentation = "=1.12.0"` para evitar deriva de edición `edition2024`), envuelto tras [adapter.ts](../../packages/typing-engine-wasm/src/adapter.ts) (`SessionControllerPort`).
  * **Evidencia V&V:** `cargo test` (`3/3` PASS), `.wasm` (`pkg-node` + `pkg-web`), `tsc --noEmit` (`5/5` workspaces) · Commit `febad21`.

---

### `KB-018` — Pruebas *Lockstep* de Paridad Bit-a-Bit (`TypeScript ↔ Rust/WASM`) y Micro-Benchmark `NFR-01`
* **Disciplina:** QA / Verification & Validation + Systems Engineering (`ADR-0001`)
* **Tema teórico:** *Differential / Lockstep Oracle Testing, Cross-Language ABI Parity & Sub-Millisecond Latency Verification*
* **Triangulación de 3 fuentes oficiales:**
  1. **Documentación Oficial (Web):** Vitest — *Test Runner & Deep Equality Assertions* (https://vitest.dev/api/expect.html#toequal) y Node.js — *Module Interop `createRequire` & CommonJS sub-packages*.
  2. **Libro de Referencia:** *Software Engineering at Google* — Titus Winters et al. (O'Reilly, Cap. 12 *Unit Testing & Differential Testing*) y *The Art of Software Testing*.
  3. **Curso / Laboratorio Práctico:** Google Testing Blog — *Differential Testing & Shadowing* (https://testing.googleblog.com/).
* **Aplicación en `APP-Mecanografia`:**
  * [wasm-parity.test.ts](../../packages/typing-engine-wasm/tests/wasm-parity.test.ts) implementa un arnés *lockstep* que ejecuta cada pulsación, `Backspace`, estado `Uint8Array` (`charStates`, `everErrored`) y `SessionSummaryDTO` sobre `TypingSessionEngine` (TS) y `WasmSessionControllerAdapter` (Rust/WASM real en `pkg-node`) comparándolos con `expect(wasm).toEqual(ts)` en los 9 casos borde + `BUG-005`/`BUG-010`, más un benchmark de 500 pulsaciones a 120 WPM validando P99 `< 16 ms` (`NFR-01`).
  * **Evidencia V&V:** `49/49` Vitest (`10/10` en `wasm-parity.test.ts` en `52 ms`) · Commit `33b5774`.

---

### `KB-019` — Desktop Companion Multiplataforma (`Tauri v2`) Compartiendo Crate Rust Hexagonal (`rlib`)
* **Disciplina:** Desktop / Packaging + Hexagonal Systems Architecture (`ADR-0001`)
* **Tema teórico:** *WebView Shell Packaging (Tauri v2), Feature-Gated Native IPC (`#[cfg(feature = "tauri-runtime")]`) & Single-Core Code Reuse (`rlib` + `cdylib`)*
* **Triangulación de 3 fuentes oficiales:**
  1. **Documentación Oficial (Web):** Tauri v2 Documentation — *Configuration (`tauri.conf.json`) & Calling Rust from the Frontend* (https://v2.tauri.app/develop/calling-rust/).
  2. **Libro de Referencia:** *Clean Architecture* — Robert C. Martin (Cap. 22 *Frameworks & Drivers as Plugins*) y *Programming Rust* (O'Reilly, Cap. *Cargo Features & Workspaces*).
  3. **Curso / Laboratorio Práctico:** Tauri v2 Official Quickstart & Cross-Platform Bundling Guide (NSIS/MSI/DMG/AppImage).
* **Aplicación en `APP-Mecanografia`:**
  * [apps/desktop-tauri](../../apps/desktop-tauri) envuelve `apps/web/dist` en Tauri v2 (`tauri.conf.json`) e importa directamente `packages/typing-engine-wasm` como `rlib` en `Cargo.toml`, exponiendo `DesktopEngineBridge` (`Mutex<RustTypingSessionEngine>`) con feature `tauri-runtime` opcional para poder probar toda la lógica IPC con `cargo test` en Docker headless sin dependencias GTK/WebKit.
  * **Evidencia V&V:** `cargo test` (`1/1` PASS) + `cargo run` health JSON en Docker + `49/49` Vitest + release tag **`v2.0.0`** · Commit `68bdea7`.

---

### `KB-020` — Multi-Tenancy Relacional (`org_id`), RBAC Estricto (`403 Forbidden`) y Analítica B2B Contract-First
* **Disciplina:** Database Architecture + Backend Security (`api-go`) + B2B Product Engineering
* **Tema teórico:** *Shared-Database Multi-Tenancy (Logical Tenant Isolation via `org_id`), Role-Based Access Control (NIST RBAC) & Least-Privilege Authorization*
* **Triangulación de 3 fuentes oficiales:**
  1. **Documentación Oficial (Web):** Google Cloud Architecture Center — *Multi-Tenancy Best Practices & Tenant Isolation* (https://cloud.google.com/architecture) y OWASP — *Broken Access Control / Multi-Tenant Isolation Cheat Sheet* (https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html).
  2. **Libro de Referencia:** *SaaS Architecture Patterns* — Tod Golding (O'Reilly, Cap. 4 *Tenant Isolation*) y *Designing Data-Intensive Applications* (Martin Kleppmann).
  3. **Curso / Laboratorio Práctico:** OWASP / PortSwigger — *Access Control & IDOR Prevention Labs* (https://portswigger.net/web-security/access-control).
* **Aplicación en `APP-Mecanografia`:**
  * [001_init.sql](../../contracts/sql/001_init.sql) define `organizations` y `organization_members` (`owner | admin | instructor | member`) regenerando automáticamente [modelo-datos-erd.md](../arquitectura/diagramas/modelo-datos-erd.md) (`10` tablas); [postgres.go](../../services/api-go/internal/repo/postgres.go) y [server.go](../../services/api-go/internal/httpapi/server.go) verifican pertenencia y rol en cada consulta devolviendo `403 Forbidden` a `member` o usuarios externos al tenant.
  * **Evidencia V&V:** `14/14` Go tests (`TestMultiTenantRBACAndOrgAnalytics`), `14/14` rutas Go=OpenAPI=Inventario, `49/49` Vitest · Commit `2357bc8`.

---

### `KB-021` — Track Bilingüe Paralelo (`ES ↔ EN`), Catálogo Plug-and-Play NFC y Cierre Integral `50/50`
* **Disciplina:** Content Architecture + Frontend Performance (`ADR-0002`, `NFR-01`)
* **Tema teórico:** *Parallel Corpus Language Acquisition, Plug-and-Play JSON Content Discovery (`import.meta.glob`) & Zero-Hot-Path UI Decorations*
* **Triangulación de 3 fuentes oficiales:**
  1. **Documentación Oficial (Web):** Vite — *Glob Import (`import.meta.glob`)* (https://vite.dev/guide/features.html#glob-import) y Unicode Consortium — *UAX #15 Normalization Forms (NFC)*.
  2. **Libro de Referencia:** *Fluent Forever* — Gabriel Wyner (comprensión paralela y memoria activa) y *Designing Web Interfaces* (O'Reilly).
  3. **Curso / Laboratorio Práctico:** Google Web.dev — *Keep the Main Thread Free for Input (`NFR-01 < 16 ms`)*.
* **Aplicación en `APP-Mecanografia`:**
  * [packages/content-packs/catalog/noticias](../../packages/content-packs/catalog/noticias) suma 3 cápsulas bilingües `.json` (`21` totales auto-descubiertas) con `parallelTranslation` normalizada a NFC; [TypingBoard.tsx](../../apps/web/src/components/TypingBoard.tsx) muestra la pista paralela toggleable fuera del loop reactivo de pulsaciones (`0` ms de impacto en `NFR-01`).
  * **Evidencia V&V:** `49/49` Vitest + `14/14` Go + `10/10` pytest + `50/50` Plan Maestro (`validate-pm-docs.py`) + release tag **`v2.1.0`** · Commit `1f5318c`.

---

### `KB-022` — DevSecOps Supply Chain (`gitleaks`, `trivy`, `govulncheck`) y Accesibilidad Automatizada WCAG 2.1 AA (`axe-core`)
* **Disciplina:** Cybersecurity + DevOps + QA / UX Accessibility
* **Tema teórico:** *Software Supply Chain Security (SLSA / OWASP ASVS L2), Call-Graph Vulnerability Analysis & Automated WCAG 2.1 AA Testing*
* **Triangulación de 3 fuentes oficiales:**
  1. **Documentación Oficial (Web):** Google SLSA Framework (https://slsa.dev/), Go Vulnerability Management `govulncheck` (https://go.dev/doc/security/vuln/) y W3C WCAG 2.1 AA (https://www.w3.org/TR/WCAG21/).
  2. **Libro de Referencia:** *Building Secure and Reliable Systems* — Heather Adkins et al. (Google / O'Reilly, Caps. 12–14 *Testing & Deploying Code*) y *Software Engineering at Google* (Cap. 12–14 *Testing*).
  3. **Curso / Laboratorio Práctico:** Google Cloud Skills Boost — *Securing the Software Supply Chain* (https://www.cloudskillsboost.google/) y Deque University — *Automated Accessibility Testing with axe-core*.
* **Aplicación en `APP-Mecanografia` (`FASE-A`):**
  * **WCAG 2.1 AA automatizado:** agregado `@axe-core/playwright` en [accessibility.spec.ts](../../apps/web/e2e/accessibility.spec.ts); en su primera ejecución descubrió y permitió corregir 6 nodos reales de contraste insuficiente (`.track-pill-*` y `.track-icon-*` en [styles.css](../../apps/web/src/styles.css)) → **`3/3` suites Playwright PASS (`0` violaciones `critical`/`serious` en 7 vistas)**.
  * **Supply Chain CI (`7` jobs + cron semanal):** agregados `.gitleaks.toml`, `trivy` (SCA/IaC), job `rust-wasm` (`4/4` `cargo test`) y `govulncheck ./...` en [ci.yml](../../.github/workflows/ci.yml); `govulncheck` detectó 40 CVEs de stdlib en Go 1.23, lo que llevó a actualizar `services/api-go/Dockerfile` y `ci.yml` a **Go `1.27`** (`No vulnerabilities found`).

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-31 | Baseline | Creación del Engineering Playbook, Runbook operativo local y Knowledge Book incremental con las primeras 8 fichas trianguladas (`KB-001`–`KB-008`: 3 fuentes oficiales + aplicación real con commit SHA). |
| `v1.1.0` | 2026-12-31 | Baseline | Reestructuración en 3 capas estándar de la industria: **Bloque A (Runbook)**, **Bloque B (Playbook Cronológico End-to-End 0→7 con diagrama ELK)** y **Bloque C (Cookbook `KB-001`–`KB-008` mapeado por Etapa)**. |
| `v1.2.0` | 2026-12-31 | Baseline | Agregado `analytics-py` al Runbook local y nueva receta triangulada **`KB-009`** (EMA de bigramas, filtro de pausas, `returnImmediately` en Pub/Sub `:pull` y paridad UUID Go↔Python — `T-39`, `85ea55b`). |
| `v1.3.0` | 2026-12-31 | Baseline | Agregada receta triangulada **`KB-010`** (Curación NFC/ASCII 40–70 palabras, pipes `stdin→stdout` y publicación Cloud CDN — `T-40`, `2440509`). |
| `v1.4.0` | 2026-12-31 | Baseline | Agregada receta triangulada **`KB-011`** (Ghost Caret GPU `translate3d` en `rAF`, `0` re-renders y búsqueda binaria `O(log N)` — `T-41`, `f1f39c2`). |
| `v1.5.0` | 2026-12-31 | Baseline | Agregada receta triangulada **`KB-012`** (Consumo atómico SQL `UPDATE ... RETURNING`, prevención TOCTOU y `409 Conflict` — `T-42`, `ce0e8df`). |
| `v1.6.0` | 2026-12-31 | Baseline | Agregada receta triangulada **`KB-013`** (Firma Ed25519 Open Badges 3.0, JSON canónico sobre PostgreSQL `JSONB` y evaluación anti-bot IKI síncrona `< 50 ms` — `T-43`, `a58fb9c`). |
| `v1.7.0` | 2026-12-31 | Baseline | Agregada receta triangulada **`KB-014`** (LinkedIn Add-to-Profile Open Badges 3.0 + Auditoría Batch Estadística IKI `NFR-07` — `T-44`, `9aeb477`, cierre Fase 2 `v1.1.0`). |
| `v1.8.0` | 2026-12-31 | Baseline | Agregada receta triangulada **`KB-015`** (*Architectural Fitness Functions* y detección semántica de drift `OpenAPI↔Go`, `EnvVars`, `0-DOM`, auto-descubrimiento de módulos y gate `--ci`). |
| `v1.9.0` | 2026-12-31 | Baseline | Agregada receta triangulada **`KB-016`** (Game Loop puro desacoplado de Canvas 2D HiDPI 60 FPS, SRS e inyección `weak_key_profiles` — `T-45`, `0b90610`). |
| `v1.10.0` | 2026-12-31 | Baseline | Agregada receta triangulada **`KB-017`** (Port del Núcleo Hexagonal a Rust → WebAssembly `wasm-bindgen` compilado en Docker `rust:1.83-slim` detrás de `SessionControllerPort` — `T-46`, `febad21`). |
| `v1.11.0` | 2027-01-01 | Baseline | Agregada receta triangulada **`KB-018`** (Pruebas *Lockstep* de Paridad 100% Bit-a-Bit `TS ↔ Rust/WASM` y Micro-Benchmark `NFR-01` — `T-47`, `33b5774`). |
| `v1.12.0` | 2027-01-01 | Baseline | Agregada receta triangulada **`KB-019`** (Desktop Companion Tauri v2 compartiendo crate Rust hexagonal `rlib` con `DesktopEngineBridge` — `T-48`, `68bdea7`, cierre Fase 3 `v2.0.0`). |
| `v1.13.0` | 2027-01-01 | Baseline | Agregada receta triangulada **`KB-020`** (Multi-Tenancy relacional por `org_id`, RBAC estricto `403 Forbidden` y Panel B2B Contract-First — `T-49`, `2357bc8`). |
| `v1.14.0` | 2027-01-02 | Baseline | Agregada receta triangulada **`KB-021`** (Track Bilingüe Paralelo ES↔EN y cierre total **`50/50 = 100%`** del Plan Maestro — `T-50`, `1f5318c`, release `v2.1.0`). |
| `v1.14.1` | 2027-01-02 | Baseline | Corregida persistencia del volumen `firebase_data` (`--import=/firebase/data/export --export-on-exit=/firebase/data/export` + `stop_signal: SIGINT` en `docker-compose.yml` evitando `EBUSY` en mountpoint). |
| `v1.15.0` | 2027-01-02 | Baseline | Incorporada la **Sección 2.1 (Ciclo de Vida de Lanzamiento de Producto — *Release Lifecycle & Exit Gates*: Pre-Alpha → GA)** en el Bloque B y actualizado el título del Bloque C a `KB-001`–`KB-021`. |
| `v1.15.1` | 2027-01-02 | Baseline | Agregado comando oficial de sincronización idempotente de esquema SQL en el Runbook local (`Bloque A`, Sec. 1.2) tras cierre de `BUG-019` (`8e71b90`). |
| `v1.16.0` | 2027-01-02 | Baseline | Agregada receta triangulada **`KB-022`** (FASE-A DevSecOps Supply Chain `gitleaks`/`trivy`/`govulncheck` Go `1.27` + Accesibilidad WCAG 2.1 AA automatizada con `@axe-core/playwright`). |
| `v1.16.1` | 2027-01-02 | Baseline | Homologadas referencias del Runbook local a **Go `1.27`** (`golang:1.27-alpine`) alineadas con `go.mod`, `Dockerfile`, `docker-compose.yml`, `ci.yml` y `AGENTS.md`. |
| `v1.16.2` | 2027-01-02 | Baseline | Documentada **Lesson Learned `LL-001`** (*Split-Brain Identity* entre `firebase_data` y `pgdata` / `UNIQUE(email)`) en el Runbook operativo local (Bloque A). |
| `v1.16.3` | 2027-01-02 | Baseline | Agregado script `scripts/reset-local-db.py` en el Runbook local y botón 1-clic **"Limpiar caché local"** en `SidebarNav` para reiniciar pruebas locales en segundos. |
