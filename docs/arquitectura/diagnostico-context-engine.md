# Diagnóstico de Context Engine (6 Requisitos) y Roadmap de Adopción

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.0.0`  
**Estado:** `Baseline`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-31`  
**Guía de Agentes:** [AGENTS.md](../../AGENTS.md)

---

## 1. Propósito
Evaluar el estado actual del sistema de planeación y contexto (*Docs-as-Code + Contract-First + Git Drift Monitor*) de `APP-Mecanografia` frente a los **6 requisitos de un Context Engine real**, y priorizar cada requisito **del más sencillo al más complejo de implementar**, indicando esfuerzo, impacto, dependencias y archivos involucrados.

---

## 2. Estado Actual de Herramientas de Planeación
1. **Capa de Repositorio (*Docs-as-Code* versionado en Git):**
   * Plan Maestro Scrum/Kanban de 4 niveles: [plan-desarrollo-sprints.md](../pm/plan-desarrollo-sprints.md) (`T-01`..`T-50`, WIP ≤ 2).
   * Sprints incrementales: `docs/pm/sprint-01`..`sprint-04`, `sprint-02.5-ux-ui.md`, `sprint-03.5-catalogo-vistas.md`.
   * Bitácora de defectos IEEE 1044: [registro-bugs-fixes.md](../pm/registro-bugs-fixes.md) (`BUG-001`..`BUG-012` con commit SHA y test de regresión).
   * Gobierno técnico: [AGENTS.md](../../AGENTS.md), `contracts/` (*Contract-First*), `docs/arquitectura/adr/ADR-0001`..`ADR-0006`.
   * Hub visual y Monitor de Drift Git: [docs-server.py](../../scripts/docs-server.py) (`http://localhost:8080/docs/`) + [manifest.json](../manifest.json) + [sync-architecture.py](../../scripts/sync-architecture.py).
2. **Capa de Agente (Antigravity):**
   * Comandos nativos: `/plan`, `/grill-me`, `/boost`, `/compact`, `/learn`.
   * Integraciones externas opcionales (no activadas hoy): GitHub Issues, Linear, Notion.

---

## 3. Diagnóstico Frente a los 6 Requisitos de un Context Engine

| # | Requisito | Estado Actual | Qué tenemos hoy | Brecha actual |
| :-: | :--- | :---: | :--- | :--- |
| 1 | **Unified system context**<br>*(Unificar señales de todas las fuentes antes de entregarlas al agente)* | 🟡 **Parcial** | `AGENTS.md` + `docs/manifest.json` + `GET /api/docs-health` (código + docs + Git local). | No agrega señales externas (PRs/Issues de GitHub, CI runs, logs de producción GCP, tableros externos). |
| 2 | **Targeted retrieval**<br>*(Recuperar solo lo necesario desde un grafo)* | 🟡 **Parcial** | Mapa de 3 segundos en `AGENTS.md` y punteros `@adr` / `@contract` / `"x-architecture"`. | La selección de archivos es manual/guiada por reglas; falta un grafo consultable (`code ↔ ADR ↔ contract ↔ test`). |
| 3 | **Token optimization**<br>*(Contexto rankeado y comprimido, sin desperdicio)* | 🟢 **Alto** | Fichas compactas (*Agent-Ready Task Spec*), lecturas por rango de líneas, `manifest.json` ligero. | Falta un generador automático de *context pack* por tarea `T-XX` con presupuesto fijo de tokens. |
| 4 | **Conflict Resolution**<br>*(Recencia + autoridad resuelven contradicciones automáticamente)* | 🟢 **Alto** | Jerarquía de autoridad explícita (`contracts/` > ADRs `Accepted` > `Superseded` > código) + recencia por Git SHA (`--check-drift` y `sync-architecture.py`). | Detecta y reporta drift automáticamente, pero la resolución/actualización documental sigue siendo asistida. |
| 5 | **Data governance**<br>*(Permisos y políticas aplicados automáticamente)* | 🟡 **Parcial** | Reglas en `AGENTS.md`, checks CI (`0` DOM en `packages/*`, `0` PII/tokens `NFR-08`, sync SQL↔ERD) y RBAC en app (`entitlements.ts`). | No existe control de acceso por rol sobre fuentes de contexto (ACLs multi-equipo / multi-sistema). |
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

## 5. Recomendación Práctica para `APP-Mecanografia`
Si deseas evolucionar nuestro sistema actual sin sobrediseñar:
1. **Quick Win inmediato (Niveles 1 + 2):** Agregar el **grafo de dependencias** en `docs/manifest.json` (`--generate-manifest`) + empaquetador `--pack-context` (~1 sesión corta, `$0`, 100% Python stdlib).
2. **Siguiente paso natural (Nivel 3 + 4):** Añadir `--check-drift` y `check-governance.py` al pipeline `.github/workflows/ci.yml`.
3. **Diferir hasta Fase 2/3 o crecimiento de equipo (Niveles 5 + 6):** Integración multi-sistema (GitHub/Linear/GCP logs) y memoria personalizada multi-repo.

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-31 | Baseline | Creación del diagnóstico de los 6 requisitos de Context Engine y ranking de implementación del más sencillo al más complejo para `APP-Mecanografia`. |
