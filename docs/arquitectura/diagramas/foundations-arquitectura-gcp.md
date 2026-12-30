# Entregable Técnico — Foundations & Capstone: Arquitectura por Capas y Stack Polistack en GCP

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.0.0`  
**Estado:** `Baseline`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-30`  
**Fase:** Diseño y Planeación de Arquitectura (SWEBOK — Architecture Design)  
**Propósito:** Definir el plano maestro (*Foundations / Capstone Architecture*) que organiza el sistema en **5 capas desacopladas**, estableciendo qué corre en el cliente (*local-first*, `< 16 ms`) y cómo escala el stack polistack en **Google Cloud Platform (GCP)**.

---

## 1. Diagrama Foundations / Capstone (5 Capas + Stack GCP)

```mermaid
%%{init: {'layout': 'elk', 'flowchart': {'curve': 'linear', 'nodeSpacing': 40, 'rankSpacing': 55}}}%%
flowchart TB
    %% =========================================================
    %% CAPA 1: PRESENTACION & CLIENTE LOCAL-FIRST
    %% =========================================================
    subgraph L1["Capa 1: Cliente & Presentación (Local-First | < 16 ms)"]
        direction LR
        Landing["Landing Page\n(Try-before-Login / SEO)"]
        BoardUI["Board UI + Caret\n(TypeScript + SolidJS)"]
        VKey["Teclado Visual\n(ANSI / ISO / JIS)"]
        ArcadeUI["Modo Arcade\n(Canvas 2D / WebGL)"]
        IDB[("IndexedDB\nGuest + Offline Sync Queue")]
    end

    %% =========================================================
    %% CAPA 2: NUCLEO DE DOMINIO PORTABLE (HEXAGONAL CORE)
    %% =========================================================
    subgraph L2["Capa 2: Núcleo de Dominio Portable (0 DOM, 0 Red — TS FSM -> Rust/WASM)"]
        direction LR
        KLayouts["packages/keyboard-layouts\n(ANSI, ISO, JIS + Mapas ES/EN/Colemak)"]
        TEngine["packages/typing-engine\n(NFC/ASCII, Dead Keys, Caret, WPM, IKI)"]
        Syntax["Tokenizador & Reglas de Track\n(Poesía, Correos, C/C++/Lisp, JSON/AI)"]
        GhostCore["Ghost & Anti-Cheat Sampler\n(Timeline IKI + Integridad)"]
    end

    %% =========================================================
    %% CAPA 3: BORDE, SEGURIDAD Y ENTREGA (GCP EDGE)
    %% =========================================================
    subgraph L3["Capa 3: Edge, Seguridad y Entrega (GCP)"]
        direction LR
        DNS["Cloud DNS + HTTPS Load Balancer"]
        Armor["Cloud Armor\n(WAF / Rate Limiting / Anti-Bot)"]
        CDN["Cloud CDN + Cloud Storage\n(SPA, WASM, Cápsulas de texto cacheadas)"]
        Auth["Identity Platform\n(Google / GitHub / Email + JWT)"]
    end

    %% =========================================================
    %% CAPA 4: SERVICIOS POLISTACK (GCP CLOUD RUN)
    %% =========================================================
    subgraph L4["Capa 4: Servicios Polistack (GCP Cloud Run — Escala a 0 en MVP)"]
        direction LR
        GoAPI["services/api-go (Go)\nSesiones, Usuarios, Tracks, Ghost,\nEmisión Open Badges 3.0, WebSockets"]
        PyJobs["services/analytics-py (Python)\nMotor Adaptativo (Bigramas/Teclas débiles),\nCurador de Noticias, Validador Antifraude IKI"]
    end

    %% =========================================================
    %% CAPA 5: DATOS, MENSAJERIA Y OBSERVABILIDAD (GCP)
    %% =========================================================
    subgraph L5["Capa 5: Datos, Mensajería y Observabilidad (GCP)"]
        direction LR
        SQL[("Cloud SQL (PostgreSQL)\nUsuarios, Perfiles, Progreso, Badges")]
        Redis[("Memorystore (Redis)\nLeaderboards, Caché caliente, Salas")]
        PubSub[["Cloud Pub/Sub\nIngesta asíncrona de KeystrokeBatch"]]
        BQ[("BigQuery\nAnalítica masiva, Mapas de calor, IKI")]
        Obs["Cloud Logging / Monitoring / Trace\n(SLOs, Alertas, Costos)"]
    end

    %% Conexiones entre capas
    Landing --> CDN
    BoardUI <--> TEngine
    VKey <--> KLayouts
    ArcadeUI <--> TEngine
    BoardUI <--> Syntax
    BoardUI <--> GhostCore
    TEngine <--> IDB

    L1 -- "Assets y textos estáticos" --> DNS --> CDN
    L1 -- "Autenticación OAuth / JWT" --> Auth
    L1 -- "HTTPS / WS (Sync asíncrono)" --> DNS --> Armor --> GoAPI

    GoAPI --> SQL
    GoAPI --> Redis
    GoAPI -- "Publica telemetría" --> PubSub
    PubSub --> BQ
    PubSub --> PyJobs
    PyJobs --> BQ
    PyJobs -- "Actualiza perfil adaptativo y cápsulas" --> SQL
    PyJobs -- "Publica noticias cacheadas" --> CDN

    GoAPI -.-> Obs
    PyJobs -.-> Obs
```

---

## 2. Diseño Detallado por Capa (Fronteras y Responsabilidades)

| Capa | Componentes | Tecnologías | Responsabilidad exacta | Regla de arquitectura (Clean / SWEBOK) |
| :--- | :--- | :--- | :--- | :--- |
| **Capa 1: Cliente & Presentación** | `apps/web` (Landing, Board, Teclado Visual, HUD, Modo Arcade) | TypeScript, SolidJS (o Svelte 5), CSS `translate3d`, Canvas 2D, IndexedDB | Pintar el tablero a 60–120 FPS, capturar eventos DOM (`keydown`, `composition`, `paste`) y gestionar persistencia *offline-first* / *guest*. | **Cero lógica de negocio** en componentes visuales; solo despachan eventos al Core y renderizan diffs mínimos. |
| **Capa 2: Núcleo de Dominio** | `packages/typing-engine`, `packages/keyboard-layouts` | TypeScript estricto (Fase 1) → Rust/WASM (Fase 3) | Normalización NFC/ASCII, validación de teclas/delimitadores, gestión de `caretIndex`, cálculo de WPM/IKI y muestreo *ghost*. | **Arquitectura Hexagonal pura:** 0 importaciones de `window`, `document` o `fetch`. 100% testeable con TDD unitario. |
| **Capa 3: Edge & Seguridad** | DNS, LB, WAF, CDN, Auth | Cloud DNS, Cloud Armor, Cloud CDN, Cloud Storage, Identity Platform | Entregar la app y cápsulas de texto con latencia mínima global, proteger APIs contra abuso y emitir tokens JWT seguros. | Terminación TLS y rate-limiting en el borde; los textos públicos nunca golpean la base de datos. |
| **Capa 4: Servicios Polistack** | `services/api-go`, `services/analytics-py` | **Go** (Cloud Run Service) + **Python** (Cloud Run Jobs) | **Go:** API transaccional rápida, fusión *guest → user*, *ghosts*, emisión de **Open Badges 3.0**. **Python:** analítica de bigramas, curación de noticias y auditoría antifraude IKI. | Servicios *stateless* en contenedores; `min-instances=0` en MVP para costo mínimo y escalado automático horizontal. |
| **Capa 5: Datos & Observabilidad** | Transaccional, Caché, Streaming, Analítica | Cloud SQL (PostgreSQL), Memorystore (Redis), Pub/Sub, BigQuery, Cloud Monitoring | Separar escrituras transaccionales (SQL) de analítica pesada de pulsaciones (BigQuery) vía Pub/Sub. | Ingesta de keystrokes **100% asíncrona**; si BigQuery o Python tienen retraso, el usuario nunca lo percibe. |

---

## 3. Estrategia de Evolución en GCP (MVP → Escala)

| Dimensión | Fase 1 (MVP — 🟢) | Fase 2 (V1.1 — 🟡) | Fase 3–4 (Escala — 🟠🔵) |
| :--- | :--- | :--- | :--- |
| **Frontend & Textos** | Cloud Storage + Cloud CDN | + Cápsulas de noticias regeneradas diariamente en CDN | + App Desktop Tauri compartiendo núcleo WASM |
| **Compute** | `api-go` en Cloud Run (`min-instances=0`) | + `analytics-py` en Cloud Run Jobs (cron diario) | `min-instances>=1` en `api-go` + autoescalado multi-región |
| **Datos** | Cloud SQL (instancia pequeña) + IndexedDB | + Pub/Sub → BigQuery + firma de Badges | + Memorystore Redis para rankings globales / B2B |
| **CI/CD & IaC** | GitHub Actions / Cloud Build + Terraform base | + Pruebas de contrato API y carga | + Entornos `dev / staging / prod` aislados |

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Baseline | Diseño inicial de las 5 capas del sistema y estrategia de evolución polistack en GCP. |
