# Entregable Técnico (#11) — Pipeline CI/CD, IaC y Despliegue Multi-Entorno en GCP

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.0.1`  
**Estado:** `Baseline`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-30`  
**Fase:** Diseño y Planeación de Arquitectura (SWEBOK — Configuration Management & Deployment View)  
**Objetivo:** Definir el flujo automatizado, reproducible y seguro desde un commit en GitHub hasta producción en **Google Cloud Platform (GCP)** para el monorepo polistack (`TypeScript`, `Go`, `Python`, futuro `Rust/WASM`).

---

## 1. Diagrama de Pipeline CI/CD y Despliegue Multi-Entorno (`flowchart LR`)

```mermaid
%%{init: {'layout': 'elk', 'flowchart': {'curve': 'linear', 'nodeSpacing': 40, 'rankSpacing': 55}}}%%
flowchart LR
    %% =========================================================
    %% 1. CONTROL DE VERSIONES (GITHUB)
    %% =========================================================
    subgraph Repo["1. Control de Versiones (GitHub)"]
        PR["Pull Request\n(feature/* -> main)"]
        Main["Rama main\n(Protected + SemVer Tags)"]
    end

    %% =========================================================
    %% 2. INTEGRACION CONTINUA (CI — GITHUB ACTIONS / CLOUD BUILD)
    %% =========================================================
    subgraph CI["2. Integración Continua (Quality Gates SWEBOK)"]
        Lint["Lint & Typecheck\nTS / Go vet / Ruff (Py)"]
        Unit["Tests Unitarios & TDD\ntyping-engine (100% casos borde)\nkeyboard-layouts | api-go | analytics-py"]
        Contract["Pruebas de Contrato\nOpenAPI v1 + JSON Schema"]
        SecScan["Escaneo de Seguridad\nSAST + Dependencias + Secret Scan"]
        Build["Build de Artefactos\nWeb SPA/WASM + Docker (api-go, analytics-py)"]

        Lint --> Unit --> Contract --> SecScan --> Build
    end

    %% =========================================================
    %% 3. REGISTRO E INFRAESTRUCTURA COMO CODIGO (IaC)
    %% =========================================================
    subgraph Reg["3. Artefactos e IaC (GCP)"]
        AR[("Artifact Registry\nImágenes Docker inmutables por SHA")]
        TF["Terraform (infra/gcp)\nCloud Run, Cloud SQL, Pub/Sub,\nBigQuery, CDN, IAM, Secret Manager"]
        SM["Secret Manager\nJWT keys, DB creds, Badge Ed25519"]
    end

    %% =========================================================
    %% 4. ENTORNOS EN GCP (DEV -> STAGING -> PROD)
    %% =========================================================
    subgraph Envs["4. Despliegue Progresivo en GCP"]
        Dev["Entorno DEV\nAuto-deploy en merge a main\nCloud Run min-instances=0"]
        Stg["Entorno STAGING\nPruebas E2E (Playwright < 16 ms)\n+ Migraciones Cloud SQL"]
        Prod["Entorno PROD\nAprobación manual / Tag vX.Y.Z\nCanary 10% -> 100% en Cloud Run\nCloud CDN invalidation"]
        Obs["Observabilidad & Rollback\nCloud Monitoring SLOs\nRollback automático si error > 1%"]

        Dev --> Stg --> Prod --> Obs
    end

    PR --> Lint
    Main --> Lint
    Build --> AR
    TF --> Envs
    SM -. "inyecta secretos en runtime" .-> Envs
    AR --> Dev
```

---

## 2. Reglas de Calidad (*Quality Gates*) por Servicio Polistack

| Componente | Linter / Formato | Pruebas obligatorias en CI | Artefacto desplegado en GCP |
| :--- | :--- | :--- | :--- |
| `contracts/` (`openapi`, `schemas`, `sql`) | Spectral / `sqlfluff` | Validación OpenAPI v1 + JSON Schema + sintaxis SQL | Fuente de verdad para generación y pruebas de contrato |
| `packages/typing-engine` + `keyboard-layouts` + `content-packs` | ESLint + `tsc --noEmit` | TDD 100% en matriz de casos borde (NFC, ASCII, Dead Keys, ISO, Backspace) | Empaquetado dentro del bundle web (y futuro `.wasm`) |
| `apps/web` | ESLint + Prettier | Component tests + E2E de latencia `< 16 ms` en Staging | Archivos estáticos en **Cloud Storage + Cloud CDN** |
| `services/api-go` | `golangci-lint` + `go vet` | Unit tests + Contract tests OpenAPI v1 + migraciones SQL | Imagen Docker distroless en **Artifact Registry → Cloud Run Service** |
| `services/analytics-py` | `ruff` + `mypy` | Unit tests de bigramas, curador de noticias y score antifraude IKI | Imagen Docker slim en **Artifact Registry → Cloud Run Jobs** |
| `infra/gcp` | `terraform fmt` + `tflint` | `terraform plan` revisado en PR | Estado remoto en **Cloud Storage Bucket** con bloqueo |

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Baseline | Pipeline CI/CD polistack, Quality Gates SWEBOK, IaC con Terraform y promoción `dev -> staging -> prod` en GCP. |
| `v1.0.1` | 2026-12-30 | Baseline | Inclusión explícita de `contracts/` y `packages/content-packs/` en los Quality Gates (`ADR-0006`). |
