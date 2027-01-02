# Entregable Técnico (#9) — Modelo de Datos Entidad-Relación (ERD) y Contratos API (Contract-First)

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.0.5`  
**Estado:** `Baseline`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2027-01-02`  
**Fase:** Diseño y Planeación de Arquitectura (SWEBOK — Data & Interface Design)  
**Consistencia Contract-First:** Todas las entidades, tipos enumerados y endpoints aquí definidos coinciden 1:1 con `flujo-input-board-caret.md`, `foundations-arquitectura-gcp.md`, `user-happy-path.md` y `core-hexagonal-c4.md`.

---

## 1. Diagrama Entidad-Relación (`erDiagram`) — Persistencia Polistack (Cloud SQL + BigQuery + IndexedDB)

> **Living Documentation:** El bloque siguiente se sincroniza automáticamente desde [001_init.sql](../../../contracts/sql/001_init.sql) mediante `python scripts/sync-architecture.py --sync`.

<!-- AUTO-GENERATED:ERD:START -->
```mermaid
erDiagram
    USERS ||--o{ KEYBOARD_PROFILES : "user_id"
    USERS ||--o{ TYPING_SESSIONS : "user_id"
    KEYBOARD_PROFILES ||--o{ TYPING_SESSIONS : "profile_id"
    CONTENT_CAPSULES ||--o{ TYPING_SESSIONS : "capsule_id"
    USERS ||--o{ GHOST_TRACKS : "user_id"
    CONTENT_CAPSULES ||--o{ GHOST_TRACKS : "capsule_id"
    TYPING_SESSIONS ||--o{ GHOST_TRACKS : "session_id"
    USERS ||--o{ CERTIFICATION_CHALLENGES : "user_id"
    CONTENT_CAPSULES ||--o{ CERTIFICATION_CHALLENGES : "capsule_id"
    USERS ||--o{ SKILL_BADGES : "user_id"
    TYPING_SESSIONS ||--o{ SKILL_BADGES : "session_id"
    USERS ||--o{ WEAK_KEY_PROFILES : "user_id"
    ORGANIZATIONS ||--o{ ORGANIZATION_MEMBERS : "org_id"
    USERS ||--o{ ORGANIZATION_MEMBERS : "user_id"
    TYPING_SESSIONS ||--o{ KEYSTROKE_EVENT_BQ : "pubsub_to_bigquery"

    USERS {
        uuid user_id PK
        string auth_provider
        string email UK
        string display_name
        timestamp created_at
    }

    KEYBOARD_PROFILES {
        uuid profile_id PK
        uuid user_id FK
        string physical_standard
        string layout_id
        string charset_mode
        boolean is_default
    }

    CONTENT_CAPSULES {
        uuid capsule_id PK
        string track_type
        string language
        string charset_mode
        int difficulty_level
        boolean validate_newlines
        text raw_text_nfc
        int grapheme_count
        string source_type
        timestamp published_at
    }

    TYPING_SESSIONS {
        uuid session_id PK
        uuid user_id FK
        string guest_id
        uuid profile_id FK
        uuid capsule_id FK
        string error_policy
        float gross_wpm
        float net_wpm
        float accuracy_pct
        float integrity_score
        boolean is_certifiable
        timestamp completed_at
    }

    GHOST_TRACKS {
        uuid ghost_id PK
        uuid user_id FK
        uuid capsule_id FK
        uuid session_id FK
        float net_wpm
        text timeline_blob_uri
        timestamp created_at
    }

    CERTIFICATION_CHALLENGES {
        uuid challenge_id PK
        uuid user_id FK
        uuid capsule_id FK
        timestamp expires_at
        timestamp consumed_at
        timestamp created_at
    }

    SKILL_BADGES {
        uuid badge_id PK
        uuid user_id FK
        uuid session_id FK,UK
        string track_type
        string physical_standard
        float net_wpm
        float accuracy_pct
        json open_badge_v3_payload
        string signature_hash
        text public_verify_url
        timestamp issued_at
    }

    WEAK_KEY_PROFILES {
        uuid user_id PK,FK
        string bigram_key PK
        float avg_iki_ms
        float error_rate
        timestamp updated_at
    }

    ORGANIZATIONS {
        uuid org_id PK
        string slug UK
        string display_name
        string plan_tier
        timestamp created_at
    }

    ORGANIZATION_MEMBERS {
        uuid org_id PK,FK
        uuid user_id PK,FK
        string role
        timestamp joined_at
    }

    KEYSTROKE_EVENT_BQ {
        uuid session_id FK "BigQuery particionado"
        int seq_idx
        float timestamp_ms
        float iki_ms
        string physical_code
        string expected_char
        string actual_char
        boolean is_correct
        boolean is_dead_key_composed
        int caret_index
    }
```
<!-- AUTO-GENERATED:ERD:END -->

---

## 2. Mapa de Propiedad de Datos por Motor de Almacenamiento

| Entidad | IndexedDB (Cliente Offline/Guest) | Cloud SQL (PostgreSQL) | Memorystore (Redis) | BigQuery (Analítica) | Cloud CDN / Storage |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `USER` / `KEYBOARD_PROFILE` | Cache de perfil activo | **Fuente de verdad** | Caché JWT/perfil | — | — |
| `CONTENT_CAPSULE` | Cache local offline | **Fuente de verdad** | — | — | **Entrega pública cacheada** |
| `TYPING_SESSION` | Cola *offline* + historial Guest | **Fuente de verdad** | Top rankings | Copia analítica | — |
| `KEYSTROKE_EVENT_BQ` | Buffer temporal en memoria | — *(no sobrecargar SQL)* | — | **Fuente de verdad** *(vía Pub/Sub)* | — |
| `GHOST_TRACK` | Cache de mejor intento | Metadatos + URI | — | — | **Blob timeline JSON** |
| `SKILL_BADGE` | — | **Fuente de verdad** | Caché URL pública | — | Imagen SVG/PNG del badge |
| `CERTIFICATION_CHALLENGE` | — | **Fuente de verdad** (`certification_challenges`) | — | — | — |
| `WEAK_KEY_PROFILE` | Cache de perfil adaptativo | **Lectura rápida** | — | **Calculado por `analytics-py`** | — |

---

## 3. Contratos API Canónicos (`services/api-go` — OpenAPI v1)

| Endpoint | Método | Consumidor | Propósito (Contract-First) |
| :--- | :---: | :--- | :--- |
| `/v1/capsules` | `GET` | `apps/web` (vía CDN) | Obtiene cápsulas filtradas por `track_type`, `language`, `charset_mode` y `difficulty_level`. |
| `/v1/users/me/dashboard` | `GET` | `apps/web` | Devuelve historial WPM/precisión, avance por Track, `WEAK_KEY_PROFILE` y elegibilidad de Badge (`#13 Dataflow`). |
| `/v1/auth/merge-guest` | `POST` | `apps/web` (tras login) | Fusiona sesiones y `KeyboardProfile` de `IndexedDB` hacia Cloud SQL (ACID + idempotente). |
| `/v1/sessions` | `POST` | `SyncWorker` (`apps/web`) | Persiste `TypingSession` idempotente (`ON CONFLICT DO NOTHING`) y publica `KeystrokeBatch` vía `TelemetryPublisherPort`. |
| `/v1/ghosts/{capsuleId}` | `GET` | `apps/web` | Devuelve el `GhostTrack` personal o de referencia para renderizar el *Ghost Caret*. |
| `/v1/certifications/challenges` | `POST` | `apps/web` | Emite un `challenge_id` único con TTL y asigna la cápsula de certificación (`ADR-0005`). |
| `/v1/certifications/verify` | `POST` | `apps/web` | Consume `challenge_id` atómicamente (`409 Conflict` si ya usado), valida IKI síncronamente y emite `SkillBadge` (Ed25519). |
| `/v1/badges/{badgeId}/verify` | `GET` | Público / LinkedIn | Endpoint público de verificación de autenticidad de la constancia (sin PII). |

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Baseline | Modelo ERD polistack inicial (IndexedDB, Cloud SQL, Redis, BigQuery, CDN) y contratos REST v1 de `api-go`. |
| `v1.0.1` | 2026-12-30 | Baseline | Sincronización automática del ERD desde `contracts/sql/001_init.sql` (`sync-architecture.py`). |
| `v1.0.2` | 2026-12-30 | Baseline | Sincronización automática del ERD desde `contracts/sql/001_init.sql` (`sync-architecture.py`). |
| `v1.0.3` | 2026-12-30 | Baseline | Sincronizadas secciones 2 y 3 con `CERTIFICATION_CHALLENGE`, `GET /v1/users/me/dashboard`, `POST /v1/certifications/challenges`, idempotencia y `409 Conflict`. |
| `v1.0.4` | 2027-01-01 | Baseline | Sincronización automática del ERD desde `contracts/sql/001_init.sql` (`sync-architecture.py`). |
| `v1.0.5` | 2027-01-02 | Baseline | Verificada paridad 100% (`10` tablas SQL + BigQuery) tras hacer idempotente `contracts/sql/001_init.sql v1.0.2` (`CREATE TABLE IF NOT EXISTS`, `BUG-019` / `8e71b90`). |
