# Entregable Técnico (#9) — Modelo de Datos Entidad-Relación (ERD) y Contratos API (Contract-First)

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.0.0`  
**Estado:** `Baseline`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-30`  
**Fase:** Diseño y Planeación de Arquitectura (SWEBOK — Data & Interface Design)  
**Consistencia Contract-First:** Todas las entidades, tipos enumerados y endpoints aquí definidos coinciden 1:1 con `flujo-input-board-caret.md`, `foundations-arquitectura-gcp.md`, `user-happy-path.md` y `core-hexagonal-c4.md`.

---

## 1. Diagrama Entidad-Relación (`erDiagram`) — Persistencia Polistack (Cloud SQL + BigQuery + IndexedDB)

```mermaid
erDiagram
    USER ||--o{ KEYBOARD_PROFILE : "configura"
    USER ||--o{ TYPING_SESSION : "ejecuta"
    USER ||--o{ GHOST_TRACK : "graba"
    USER ||--o{ SKILL_BADGE : "obtiene"
    USER ||--o{ WEAK_KEY_PROFILE : "tiene"

    KEYBOARD_PROFILE ||--o{ TYPING_SESSION : "usado_en"
    CONTENT_CAPSULE ||--o{ TYPING_SESSION : "practicada_en"
    CONTENT_CAPSULE ||--o{ GHOST_TRACK : "pertenece_a"

    TYPING_SESSION ||--o{ KEYSTROKE_EVENT_BQ : "genera_en_BigQuery"
    TYPING_SESSION ||--o| GHOST_TRACK : "origina"
    TYPING_SESSION ||--o| SKILL_BADGE : "certifica"

    USER {
        uuid user_id PK
        string auth_provider "google | github | email"
        string email UK
        string display_name
        timestamp created_at
    }

    KEYBOARD_PROFILE {
        uuid profile_id PK
        uuid user_id FK
        string physical_standard "ANSI | ISO | JIS"
        string layout_id "es-LA-qwerty | es-ES-qwerty | en-US-qwerty | colemak"
        string charset_mode "ascii | unicode"
        boolean is_default
    }

    CONTENT_CAPSULE {
        uuid capsule_id PK
        string track_type "fundamentos | positivo | poesia | correo | noticias | codigo | ai_agents"
        string language "es | en | bilingual"
        string charset_mode "ascii | unicode"
        int difficulty_level "1..10"
        boolean validate_newlines
        text raw_text_nfc
        int grapheme_count
        string source_type "curated | news_pipeline | adaptive"
        timestamp published_at
    }

    TYPING_SESSION {
        uuid session_id PK
        uuid user_id FK "nullable en Guest Mode"
        string guest_id "IndexedDB local ID"
        uuid profile_id FK
        uuid capsule_id FK
        string error_policy "flow | strict | diacritic-tolerant"
        float gross_wpm
        float net_wpm
        float accuracy_pct
        float integrity_score "0.0..1.0 antifraude IKI"
        boolean is_certifiable
        timestamp completed_at
    }

    KEYSTROKE_EVENT_BQ {
        uuid session_id FK "Particionado por fecha en BigQuery"
        int seq_idx
        float timestamp_ms
        float iki_ms "Inter-Key Interval"
        string physical_code "KeyboardEvent.code"
        string expected_char "NFC"
        string actual_char "NFC"
        boolean is_correct
        boolean is_dead_key_composed
        int caret_index
    }

    GHOST_TRACK {
        uuid ghost_id PK
        uuid user_id FK
        uuid capsule_id FK
        uuid session_id FK
        float net_wpm
        string timeline_blob_uri "Cloud Storage / JSON compacto"
        timestamp created_at
    }

    SKILL_BADGE {
        uuid badge_id PK
        uuid user_id FK
        uuid session_id FK
        string track_type
        string physical_standard "ANSI | ISO | JIS"
        float net_wpm
        float accuracy_pct
        json open_badge_v3_payload "Open Badges 3.0"
        string signature_hash "Ed25519 / HMAC"
        string public_verify_url
        timestamp issued_at
    }

    WEAK_KEY_PROFILE {
        uuid user_id FK
        string bigram_key "ej. 'qu', '{}', 'ñ+a'"
        float avg_iki_ms
        float error_rate
        timestamp updated_at
    }
```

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
| `WEAK_KEY_PROFILE` | Cache de perfil adaptativo | **Lectura rápida** | — | **Calculado por `analytics-py`** | — |

---

## 3. Contratos API Canónicos (`services/api-go` — OpenAPI v1)

| Endpoint | Método | Consumidor | Propósito (Contract-First) |
| :--- | :---: | :--- | :--- |
| `/v1/capsules` | `GET` | `apps/web` (vía CDN) | Obtiene cápsulas filtradas por `track_type`, `language`, `charset_mode` y `difficulty_level`. |
| `/v1/auth/merge-guest` | `POST` | `apps/web` (tras login) | Fusiona sesiones y `KeyboardProfile` de `IndexedDB` (`guest_id`) hacia `user_id` en Cloud SQL. |
| `/v1/sessions` | `POST` | `SyncWorker` (`apps/web`) | Persiste `TypingSession` en Cloud SQL y publica `KeystrokeBatch` en **Cloud Pub/Sub → BigQuery**. |
| `/v1/ghosts/{capsuleId}` | `GET` | `apps/web` | Devuelve el `GhostTrack` personal o de referencia para renderizar el *Ghost Caret*. |
| `/v1/certifications/verify` | `POST` | `apps/web` | Ejecuta validación antifraude IKI y emite un `SkillBadge` firmado (**Open Badges 3.0**). |
| `/v1/badges/{badgeId}/verify` | `GET` | Público / LinkedIn | Endpoint público de verificación de autenticidad de la constancia. |

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Baseline | Modelo ERD polistack inicial (IndexedDB, Cloud SQL, Redis, BigQuery, CDN) y contratos REST v1 de `api-go`. |
