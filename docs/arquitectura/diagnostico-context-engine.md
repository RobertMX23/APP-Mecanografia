# Diagnóstico de Context Engine (6 Requisitos) y Roadmap de Adopción

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.2.0`  
**Estado:** `Baseline`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2027-01-02`  
**Guía de Agentes:** [AGENTS.md](../../AGENTS.md) (`v1.3.0`) · **Matriz de Madurez:** [matriz-madurez-12-disciplinas.md](./matriz-madurez-12-disciplinas.md)

---

## 1. Propósito
Evaluar el estado actual del sistema de planeación y contexto (*Docs-as-Code + Contract-First + Git Drift Monitor*) de `APP-Mecanografia` frente a los **6 requisitos de un Context Engine real**, y priorizar cada requisito **del más sencillo al más complejo de implementar**, indicando esfuerzo, impacto, dependencias y archivos involucrados.

---

## 2. Estado Actual de Herramientas de Planeación
1. **Capa de Repositorio (*Docs-as-Code* versionado en Git):**
   * Plan Maestro Scrum/Kanban de 4 niveles: [plan-desarrollo-sprints.md](../pm/plan-desarrollo-sprints.md) (`T-01`..`T-50`, WIP ≤ 2).
   * Sprints incrementales: `docs/pm/sprint-01`..`sprint-08`, `sprint-02.5-ux-ui.md`, `sprint-03.5-catalogo-vistas.md` (`50/50` tareas cerradas en `v2.1.0`).
   * Bitácora de defectos IEEE 1044: [registro-bugs-fixes.md](../pm/registro-bugs-fixes.md) (`BUG-001`..`BUG-018` con commit SHA y test de regresión).
   * Conocimiento y auditoría: [engineering-playbook-runbook.md](../guias/engineering-playbook-runbook.md) (`KB-001`–`KB-021`) y [matriz-madurez-12-disciplinas.md](./matriz-madurez-12-disciplinas.md).
   * Gobierno técnico: [AGENTS.md](../../AGENTS.md), `contracts/` (*Contract-First*), `docs/arquitectura/adr/ADR-0001`..`ADR-0006`.
   * Hub visual, Grafo de Contexto y Monitor de Drift Git: [docs-server.py](../../scripts/docs-server.py) (`http://localhost:8080/docs/`, `/api/context-graph`, `--query-context`, `--check-drift --ci`) + [manifest.json](../manifest.json) + [sync-architecture.py](../../scripts/sync-architecture.py).
2. **Capa de Agente (Antigravity):**
   * Comandos nativos: `/plan`, `/grill-me`, `/boost`, `/compact`, `/learn`.
   * Integraciones externas opcionales (no activadas hoy): GitHub Issues, Linear, Notion.

---

## 3. Diagnóstico Frente a los 6 Requisitos de un Context Engine

| # | Requisito | Estado Actual | Qué tenemos hoy | Brecha actual |
| :-: | :--- | :---: | :--- | :--- |
| 1 | **Unified system context**<br>*(Unificar señales de todas las fuentes antes de entregarlas al agente)* | 🟡 **Parcial** | `AGENTS.md` + `docs/manifest.json` + `GET /api/docs-health` (código + docs + Git local). | No agrega señales externas (PRs/Issues de GitHub, CI runs, logs de producción GCP, tableros externos). |
| 2 | **Targeted retrieval**<br>*(Recuperar solo lo necesario desde un grafo)* | 🟢 **Implementado** | Grafo determinista `"graph"` en `docs/manifest.json` (`x-architecture` + `@adr/@contract/@nfr` + enlaces `.md` + índice inverso `referencedBy`), endpoint `GET /api/context-graph?q=...` y CLI `--query-context`. | Extender con vista visual interactiva del grafo en el Docs Hub si el equipo crece. |
| 3 | **Token optimization**<br>*(Contexto rankeado y comprimido, sin desperdicio)* | 🟢 **Alto** | Fichas compactas (*Agent-Ready Task Spec*), lecturas por rango de líneas, `manifest.json` ligero y `--query-context` puntual. | Falta un empaquetador `--pack-context T-XX` con presupuesto fijo de tokens. |
| 4 | **Conflict Resolution**<br>*(Recencia + autoridad resuelven contradicciones automáticamente)* | 🟢 **Implementado** | Jerarquía explícita (`contracts/` > ADRs `Accepted` > código) + **16 reglas activas** en `ci.yml` (`--check-drift --ci`: 11 Git + 5 Fitness Functions semánticas `OpenAPI↔Go`, `EnvVars`, `0-DOM`, cobertura `10/10` módulos, `validate-pm-docs.py`). | Pesos de autoridad declarativos (`docs/context-policy.json`) para resolución automática en multi-repo. |
| 5 | **Data governance**<br>*(Permisos y políticas aplicados automáticamente)* | 🟢 **Alto (Base CI)** | Reglas en `AGENTS.md`, checks CI automáticos (`0` DOM en `packages/*`, `0` PII/tokens `NFR-08`, sync SQL↔ERD, RBAC `403` multi-tenant). | Sumar `gitleaks` + `trivy` en CI (Fase A) y ACLs por rol sobre fuentes externas de contexto. |
| 6 | **Personalized relevance**<br>*(Acotado a repos, equipo e historial de trabajo)* | 🟡 **Parcial** | Contexto acotado a `APP-Mecanografia`, historial de sprints/bugs y entorno local (Windows + `.venv` + Docker). | No hay memoria estructurada persistente por desarrollador/equipo entre múltiples repositorios y sesiones largas. |

---

## 4. Ranking: Del Más Sencillo al Más Complejo de Implementar

```mermaid
%%{init: {'flowchart': {'defaultRenderer': 'elk', 'curve': 'orthogonal'}}}%%
flowchart LR
    R1["1. Token Optimization\n(Muy Baja · 1-2 h)"] --> R2["2. Targeted Retrieval\n(Baja · 3-4 h)"]
    R2 --> R3["3. Conflict Resolution\n(Media-Baja · 4-6 h)"]
    R3 --> R4["4. Data Governance\n(Media · 1 día)"]
    R4 --> R5["5. Unified System Context\n(Media-Alta · 2-3 días)"]
    R5 --> R6["6. Personalized Relevance\n(Alta · 1-2 semanas)"]
```

### Nivel 1 (Más sencillo) — **Token Optimization**
* **Complejidad:** 🟢 **Muy Baja** (`1–2 horas`) · **Costo:** `$0` (100% Python stdlib en `.venv`).
* **Por qué es el más fácil:** Ya contamos con `AGENTS.md`, `docs/manifest.json` y el formato *Agent-Ready Task Spec*. Solo falta automatizar el empaquetado.
* **Implementación concreta en este repo:**
  * Agregar un subcomando en `scripts/docs-server.py --pack-context T-38` (o script `scripts/context-pack.py`) que genere un resumen compacto en Markdown (< 2,000 tokens) con solo el bloque de la tarea, sus ADRs enlazados, contratos relevantes y estado Git actual.
* **ROI:** Alto e inmediato (menos tokens por turno y arranque de sesión más rápido).

### Nivel 2 — **Targeted Retrieval (Grafo Ligero Local)**
* **Complejidad:** 🟢 **Baja** (`3–4 horas`) · **Costo:** `$0`.
* **Por qué es sencillo:** Ya obligamos metadatos `"x-architecture"` en `package.json` y `@adr` / `@contract` / `@nfr` en `src/ports.ts` y `src/types.ts`.
* **Implementación concreta en este repo:**
  * Extender `scripts/docs-server.py --generate-manifest` para escanear esos punteros (`@adr`, `@contract`, `@nfr`, `x-architecture`) y emitir una sección `"graph"` dentro de `docs/manifest.json` mapeando `archivo_codigo -> [ADRs, contratos, tests]`.
  * Exponer `GET /api/context-graph?file=...` o CLI `--query-context <archivo>` para recuperar únicamente los nodos relacionados.
* **ROI:** Muy alto (convierte nuestras reglas estáticas en un grafo determinista consultable).

### Nivel 3 — **Conflict Resolution (Autoridad + Recencia Automatizada)**
* **Complejidad:** 🟡 **Media-Baja** (`4–6 horas`) · **Costo:** `$0`.
* **Por qué está en medio:** Ya tenemos la base fuerte (`sync-architecture.py` + `docs-server.py --check-drift` + jerarquía `contracts/ > ADRs > código`).
* **Implementación concreta en este repo:**
  * Incorporar `scripts/docs-server.py --check-drift --strict` como *gate* en `.github/workflows/ci.yml` para bloquear PRs si `contracts/` o `api-go` cambian sin actualizar `inventario-variables-contratos.md` o `ADR`.
  * Definir pesos explícitos de autoridad en un archivo `docs/context-policy.json` (ej. `contracts/* = 100`, `ADR Accepted = 90`, `ADR Superseded = 0`, `código = 70`) para resolver contradicciones con criterio determinista.
* **ROI:** Alto (garantiza que la documentación viva nunca se degrade silenciosamente).

### Nivel 4 — **Data Governance (Políticas Automáticas y Redacción)**
* **Complejidad:** 🟡 **Media** (`1 día`) · **Costo:** `$0`.
* **Por qué sube la complejidad:** Requiere interceptar entradas/salidas de contexto y validar políticas de seguridad/privacidad de forma automática, no solo por convención en `AGENTS.md`.
* **Implementación concreta en este repo:**
  * Crear un *linter* de gobierno en CI (`scripts/check-governance.py`) que verifique automáticamente: (a) `0` imports DOM en `packages/*`, (b) `0` secretos/PII/JWTs en docs y logs, (c) encabezados SemVer válidos en `.md`, (d) lista de archivos excluidos del contexto del agente (`.contextignore` para `.env`, llaves privadas, credenciales).
* **ROI:** Medio-Alto (evita fugas accidentales de credenciales o violaciones arquitectónicas en CI).

### Nivel 5 — **Unified System Context (Integración Multi-Fuente)**
* **Complejidad:** 🟠 **Media-Alta** (`2–3 días`) · **Costo:** `$0` (APIs gratuitas/MCP) o suscripción SaaS si aplica.
* **Por qué es complejo:** Sale del repositorio local. Implica autenticar y normalizar señales heterogéneas (GitHub Issues/PRs, GitHub Actions CI, logs/alertas de Google Cloud Run/Cloud SQL, o un gestor como Linear/Notion) en un esquema común antes de entregarlo al agente.
* **Implementación concreta en este repo:**
  * Conectar el plugin oficial de **GitHub** (PRs, Issues, CI status) y un agregador ligero que mezcle estado de Git + CI + `manifest.json` en un snapshot unificado.
* **ROI:** Medio hoy (equipo de 1 persona); **Muy Alto** cuando haya múltiples contribuidores y despliegues frecuentes en GCP.

### Nivel 6 (Más complejo) — **Personalized Relevance (Memoria Multi-Repo y Perfil de Equipo)**
* **Complejidad:** 🔴 **Alta** (`1–2 semanas` + mantenimiento continuo) · **Costo:** Infraestructura de almacenamiento/embeddings si se hace a escala.
* **Por qué es el más complejo:** Exige modelar historial de trabajo por desarrollador, preferencias, ownership de módulos (`CODEOWNERS`), patrones de errores recurrentes y relevancia temporal a través de múltiples repositorios y conversaciones, sin introducir ruido ni contexto obsoleto.
* **Implementación progresiva realista:**
  * Corto plazo (simple): mantener un archivo local de preferencias/aprendizajes del equipo + `CODEOWNERS` + `/learn`.
  * Largo plazo (empresarial): índice de grafos + memoria por usuario acoplada a Git history y PR reviews.
* **ROI:** Bajo hoy para 1 repositorio; **Crítico** en organizaciones con > 5 repos y varios equipos.

---

## 5. Mapa de 12 Disciplinas y Tendencias Frontier en `APP-Mecanografia`

Al completar las 4 fases (`v2.1.0`, `50/50` tareas), el proyecto opera sobre **12 disciplinas técnicas diferenciadas** (auditadas con escalas oficiales de industria en [matriz-madurez-12-disciplinas.md](./matriz-madurez-12-disciplinas.md)). Esto obliga a diseñar el contexto y la planeación **por dominio/disciplina**, no como un bloque plano.

### 5.1 Tendencias *Frontier* Aplicadas (con matices modernos)
1. **Contract-First / API-First (`OpenAPI`, `JSON Schema`, `Google AIP-148`):** Base verificable tanto para humanos como para agentes de IA y pipelines CI.
2. **Clean Code + Arquitectura Hexagonal + *Modular Monolith*:** Se evita la fragmentación prematura en microservicios; solo se separan servicios por frontera real de runtime (`packages/*` TS, `services/api-go`, `services/analytics-py`).
3. **Arquitectura Híbrida de 3 Velocidades (Local-First + ACID + Event-Driven):**
   * **Local-First (`< 16 ms` P99):** Loop de tecleo en navegador (`IndexedDB` + reactividad granular), cero red en el *hot path*.
   * **Síncrono ACID:** Identidad, `merge-guest` y consumo atómico de retos de certificación (`PostgreSQL 16`).
   * **Event-Driven Asíncrono (EDA):** `Pub/Sub → BigQuery` para telemetría IKI, analítica OLAP, ML y curación de contenido.
4. **Zero-Trust + Provenance Criptográfica:** JWT en cada petición, RBAC/Entitlements, `0` PII/tokens en logs (`NFR-08`), validación estadística IKI y firma `Ed25519` (Open Badges 3.0).
5. **Spec-Driven / Context Engineering:** Contratos, ADRs, tests automatizados y Monitor de Drift Git actúan como sistema inmune entre disciplinas.

### 5.2 Matriz de 12 Disciplinas Activas

| # | Disciplina | Dónde vive en el proyecto | Patrón / Tendencia *Frontier* aplicada | Estado actual |
| :-: | :--- | :--- | :--- | :---: |
| **1** | **Architecture & Governance (ADRs / Docs-as-Code)** | `AGENTS.md`, `docs/arquitectura/adr/`, `contracts/`, `scripts/docs-server.py` | **Contract-First + Living Docs + 16 Fitness Functions + Grafo `"graph"`** | 🟢 Activo (`v2.1.0`) |
| **2** | **UX / UI Engineering & Design Systems** | `docs/arquitectura/estandar-ui-ux.md`, `apps/web/src/styles.css`, `HandGuideOverlay.tsx`, `VisualKeyboard.tsx` | **Material 3 / WCAG 2.1 AA**, geometría `15.0u` ANSI/ISO/JIS, SVG animado sin dependencias | 🟢 Activo (`v1.0.19`) |
| **3** | **Frontend Engineering (Local-First)** | `apps/web/`, `packages/typing-engine/`, `packages/keyboard-layouts/` | **Local-First (`< 16 ms` P99)**, reactividad granular (SolidJS), **Hexagonal Core (0 DOM)**, `IndexedDB` + Ghost + Canvas 2D | 🟢 Activo (`v2.1.0`) |
| **4** | **Backend & API Engineering** | `services/api-go/`, `contracts/openapi/v1.yaml` | **Google AIP-148**, Go distroless (`14 MB`), `14/14` rutas paridad OpenAPI, idempotencia y RBAC multi-tenant | 🟢 Activo (`v2.1.0`) |
| **5** | **Database Engineering (OLTP)** | `contracts/sql/001_init.sql`, `services/api-go/internal/repo/postgres.go` | **PostgreSQL 16 ACID** (`10` tablas), transacciones `merge-guest`, consumo atómico `409`, sync automático SQL ↔ ERD | 🟢 Activo (`v2.1.0`) |
| **6** | **Data Architecture & Data Pipelines (OLAP / EDA)** | `docs/arquitectura/diagramas/dataflow-progreso-usuario.md`, `services/analytics-py/` | **Event-Driven (Pub/Sub → BigQuery)**, separación estricta **OLTP (Cloud SQL) vs. OLAP (BigQuery)** | 🟢 Activo (`T-38`–`T-40`) |
| **7** | **Machine Learning & Adaptive Pedagogy** | `ADR-0002`, `services/analytics-py/`, `arcade-engine.ts` | **Auditoría IKI (`iki_auditor.py`)** + **EMA bigramas** + **SRS / `Tier 1–5`** (MLOps `0.5 → 2` en Fase D) | 🟢 Base activa (`MLOps 0.5/2`) |
| **8** | **Cybersecurity & Anti-Cheat** | `ADR-0004`, `ADR-0005`, `certifier.go`, `auth.go`, `NFR-08` | **Zero-Trust JWT**, RBAC `403`, **0 PII/tokens en logs**, **firma Ed25519** (Open Badges 3.0) + reto atómico `409` | 🟢 Activo (`OWASP L2`) |
| **9** | **Cloud Engineering & DevOps (FinOps / IaC)** | `infra/gcp/*.tf`, `docker-compose.yml`, `.github/workflows/` | **IaC (Terraform)**, **Serverless Scale-to-Zero** (`Cloud Run min-instances=0`), Cloud CDN, **FinOps**, paridad local 1:1 | 🟢 Activo (`Software Factory 4/5`) |
| **10** | **QA, SRE & Observability** | `vitest` (`51/51`), Go (`14/14`), pytest (`10/10`), Rust (`4/4`), Playwright `e2e/`, `nfrs-slos.md`, `monitoring.tf` | **Google SRE (SLOs/Error Budgets)**, pirámide completa + pruebas *lockstep* diferenciales TS ↔ WASM | 🟢 Activo (`v2.1.0`) |
| **11** | **Product & Program Management** | `docs/pm/plan-desarrollo-sprints.md`, `docs/pm/registro-bugs-fixes.md`, `scripts/validate-pm-docs.py` | **Scrum Vertical Slicing + Kanban (WIP ≤ 2) + IEEE 1044 + Matriz Agéntica** | 🟢 Activo (`50/50 = 100%`) |
| **12** | **Systems Engineering (Rust / WASM & Desktop)** | `packages/typing-engine-wasm/`, `apps/desktop-tauri/` | **Single-Core Multi-Target (`cdylib` + `rlib`)**, compilación hermética Docker, paridad bit-a-bit `10/10` | 🟢 Activo (`v2.0.0+`) |

### 5.3 Implicación Arquitectónica para el Context Engine
Con 12 disciplinas activas, el objetivo del Context Engine es **aislar contexto y contratos por disciplina** (por ejemplo: consultar `--query-context 001_init.sql` devuelve al instante todas las dependencias de `Database`, `Backend`, `Data Pipeline`, `QA` y `Docs` sin escanear el repositorio entero).

---

## 6. Recomendación Práctica para `APP-Mecanografia`
Si deseas evolucionar nuestro sistema actual sin sobrediseñar:
1. **Quick Win inmediato (Niveles 1 + 2):** Agregar el **grafo de dependencias** en `docs/manifest.json` (`--generate-manifest`) + empaquetador `--pack-context` (~1 sesión corta, `$0`, 100% Python stdlib).
2. **Siguiente paso natural (Nivel 3 + 4):** Añadir `--check-drift` y `check-governance.py` al pipeline `.github/workflows/ci.yml`.
3. **Diferir hasta Fase 2/3 o crecimiento de equipo (Niveles 5 + 6):** Integración multi-sistema (GitHub/Linear/GCP logs) y memoria personalizada multi-repo.

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-31 | Baseline | Creación del diagnóstico de los 6 requisitos de Context Engine y ranking de implementación del más sencillo al más complejo para `APP-Mecanografia`. |
| `v1.1.0` | 2026-12-31 | Baseline | Incorporación de la Matriz de 11 Disciplinas activas, validación de tendencias *frontier* (Arquitectura Híbrida de 3 velocidades, Modular Monolith, Zero-Trust) e implicación de aislamiento de contexto por disciplina. |
| `v1.2.0` | 2027-01-02 | Baseline | Sincronización al cierre `v2.1.0` (`50/50`, `BUG-001`–`BUG-018`), ampliación a **12 Disciplinas** (sumando Systems Engineering Rust/WASM & Tauri + enlace a `matriz-madurez-12-disciplinas.md`) y activación del **Nivel 2 (*Targeted Retrieval*)** mediante `"graph"` en `docs/manifest.json`, `GET /api/context-graph` y CLI `--query-context`. |
