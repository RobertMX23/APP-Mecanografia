# APP-Mecanografia

Plataforma moderna de mecanografía **local-first (`< 16 ms`)**, soporte nativo **ANSI / ISO / JIS** y **ASCII / Unicode NFC**, tracks progresivos (español, noticias, poesía, correos, código C/C++/Lisp y AI-Era JSON/Scripts/Prompts), certificación verificable (**Open Badges 3.0**) y arquitectura **polistack escalable en GCP**.

## Estructura del Monorepo (`ADR-0006`)

```text
app-MECANOGRAFIA/
├── .github/workflows/       # Quality Gates SWEBOK (lint, TDD, contract sync)
├── contracts/               # Fuente de verdad Contract-First (SQL, OpenAPI v1, JSON Schema)
├── packages/
│   ├── keyboard-layouts/    # Geometrías ANSI, ISO (IntlBackslash), JIS + mapas de dedos
│   ├── typing-engine/       # Núcleo hexagonal puro (0 DOM — TS FSM -> Rust/WASM)
│   └── content-packs/       # Cápsulas semilla offline (Progresivo, Código, AI-Agents)
├── apps/
│   └── web/                 # Frontend SPA/PWA (TypeScript + SolidJS)
├── services/
│   ├── api-go/              # Core API en Go (Cloud Run)
│   └── analytics-py/        # Worker Python (Cloud Run Jobs: BigQuery, noticias, IKI)
├── infra/gcp/               # Terraform (GCP)
├── docs/                    # Hub de Arquitectura, 15 diagramas, 6 ADRs, NFRs, PM e Inventario
└── scripts/                 # docs-server.py y sync-architecture.py (Code -> Diagrama)
```

## Comandos rápidos locales

```powershell
# Levantar el Hub de Arquitectura, Visor Pan & Zoom, Inventario y Lector (Live-Reload)
python scripts/docs-server.py --port 8080

# Sincronizar diagramas desde contracts/sql/001_init.sql (Living Documentation)
python scripts/sync-architecture.py --sync

# Verificar sincronía arquitectura <-> contratos (usado también en CI)
python scripts/sync-architecture.py --check
```

## Documentación
* **Hub local:** `http://localhost:8080/docs/`
* **Análisis y Roadmap:** [docs/analisis-exploratorio.md](./docs/analisis-exploratorio.md)
* **Plan Sprint 1:** [docs/pm/sprint-01.md](./docs/pm/sprint-01.md)
* **Inventario Contract-First:** [docs/arquitectura/inventario-variables-contratos.md](./docs/arquitectura/inventario-variables-contratos.md)
