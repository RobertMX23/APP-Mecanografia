# Inventario Canónico de Variables, Entidades y Contratos (Contract-First)

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.0.17`  
**Estado:** `Baseline`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2027-01-02`  
**Propósito:** Fuente única de verdad (*Single Source of Truth*) para todas las variables de dominio, enums, campos de entidades, DTOs, puertos hexagonales, endpoints REST y variables de entorno en GCP.

---

## 1. Tipos Enumerados de Dominio (Enums)

| Variable / Tipo | Valores permitidos | Capa / Uso | Descripción |
| :--- | :--- | :--- | :--- |
| `PhysicalStandard` | `"ANSI" \| "ISO" \| "JIS"` | Core / Layouts / SQL | Estándar físico del teclado (geometría de `Enter`, `ShiftLeft`, `IntlBackslash`). |
| `CharsetMode` | `"ascii" \| "unicode"` | Core / Cápsulas | `ascii` (imprimibles 32–126 para código/JSON) o `unicode` (UTF-8 NFC multiidioma). |
| `ErrorPolicy` | `"flow" \| "strict" \| "diacritic-tolerant"` | `typing-engine` | Política de manejo de error y avance del `caretIndex`. |
| `TrackType` | `"fundamentos" \| "positivo" \| "poesia" \| "narrativa" \| "correo" \| "noticias" \| "codigo" \| "ai_agents" \| "certificacion"` | Contenido / API | Track temático de aprendizaje y reglas de formato (`Enter`, sintaxis). |
| `SessionStatus` | `"IDLE" \| "LOADING" \| "READY" \| "TYPING" \| "COMPOSING" \| "PAUSED" \| "COMPLETED" \| "SYNCING" \| "INVALIDATED"` | `SessionStateMachine` | Estado actual del ciclo de vida de una sesión en el cliente. |
| `CharStateCode` | `0 (PENDIENTE) \| 1 (CORRECTO) \| 2 (ERROR) \| 3 (CORREGIDO)` | `Uint8Array` en Core | Estado compacto por grafema para renderizado granular `< 16 ms`. |

---

## 2. Variables de Estado de Sesión y DTOs del Núcleo (Hexagonal Core)

| Nombre | Tipo | Contenedor / DTO | Propósito |
| :--- | :--- | :--- | :--- |
| `physicalCode` | `string` | `KeyInputDTO` / `KeystrokeEvent` | Código físico del teclado (`KeyboardEvent.code`, ej. `"KeyA"`, `"IntlBackslash"`). |
| `key` | `string` | `KeyInputDTO` | Carácter lógico producido por el SO antes de normalización NFC. |
| `isComposing` | `boolean` | `KeyInputDTO` | Indica si hay composición IME activa (evita falsos errores). |
| `isDeadKey` | `boolean` | `KeyInputDTO` | Indica si `event.key === "Dead"` (acento o diacrítico pendiente). |
| `isPaste` | `boolean` | `KeyInputDTO` | Señal antifraude; bloqueado en Modo Certificación. |
| `timestampMs` | `number` | `KeyInputDTO` / `KeystrokeEvent` | Marca temporal de alta resolución (`performance.now()`). |
| `ikiMs` | `number` | `KeystrokeEvent` | *Inter-Key Interval* (`t_now - t_prev`), base para bigramas lentos y antifraude. |
| `caretIndex` | `number` | `TypingSessionState` | Posición actual del cursor en el arreglo `targetGraphemes`. |
| `targetGraphemes` | `string[]` | `TypingSessionState` | Texto objetivo normalizado a Unicode NFC y segmentado por grafemas. |
| `charStates` | `Uint8Array` | `TypingSessionState` | Arreglo tipado de estados (`0..3`) de cada carácter para mutación O(1). |
| `everErrored` | `Uint8Array` | `TypingSessionState` | Máscara inmutable (`0 \| 1`) que preserva si una posición falló alguna vez, incluso tras `Backspace` (`BUG-005`). |
| `prevCaretIndex` | `number` | `InputResultDTO` | Índice del caret antes de procesar la tecla (para diff visual). |
| `nextCaretIndex` | `number` | `InputResultDTO` | Índice del caret después de procesar la tecla (`translate3d`). |
| `triggerShake` | `boolean` | `InputResultDTO` | Indica al Board si debe disparar feedback visual de bloqueo (modo `strict`). |
| `avancePct` | `number` | `SessionMetricsDTO` | Porcentaje de avance en vivo `(caretIndex / graphemeCount) * 100` (Dataflow `#13`). |
| `cpm` | `number` | `SessionMetricsDTO` / `SessionSummaryDTO` | Caracteres/teclas por minuto (`totalTyped / elapsedMin`), estándar en evaluaciones de mecanografía (`BUG-005`). |
| `correctedErrors` | `number` | `SessionMetricsDTO` / `SessionSummaryDTO` | Conteo de posiciones marcadas en `CharStateCode.CORRECTED` (ámbar) tras fallo y corrección (`BUG-005`). |
| `uncorrectedErrors` | `number` | `SessionMetricsDTO` / `SessionSummaryDTO` | Conteo de posiciones en `CharStateCode.ERROR` (rojo) sin corregir al cierre (`BUG-005`). |
| `challenge_id` | `UUID` | `CertificationRequest` | Nonce de un solo uso emitido por `api-go` para validar sesiones de certificación (`ADR-0005`). |

---

## 3. Entidades y Campos Persistentes (Cloud SQL, BigQuery, IndexedDB)

> **Convención de nombres:** Entidad de dominio en **Singular** (`User`, `TypingSession`); tabla física en PostgreSQL (`contracts/sql/001_init.sql`) en **Plural `snake_case`** (`users`, `typing_sessions`).

| Entidad | Campo | Tipo | Almacenamiento | Descripción |
| :--- | :--- | :--- | :--- | :--- |
| `USER` | `user_id` | `UUID (PK)` | Cloud SQL | Identificador único del usuario autenticado. |
| `USER` | `auth_provider` | `string` | Cloud SQL | Proveedor OAuth (`google`, `github`, `email`). |
| `KEYBOARD_PROFILE` | `profile_id` | `UUID (PK)` | Cloud SQL / IndexedDB | Perfil de teclado asociado al usuario o invitado. |
| `KEYBOARD_PROFILE` | `layout_id` | `string` | Cloud SQL / IndexedDB | Distribución lógica (`es-LA-qwerty`, `es-ES-qwerty`, `en-US-qwerty`, `colemak`). |
| `CONTENT_CAPSULE` | `capsule_id` | `UUID (PK)` | Cloud SQL / CDN / IDB | Identificador de la cápsula de texto. |
| `CONTENT_CAPSULE` | `raw_text_nfc` | `text` | Cloud SQL / CDN / IDB | Texto normalizado a Unicode NFC listo para segmentar. |
| `CONTENT_CAPSULE` | `validate_newlines` | `boolean` | Cloud SQL / CDN / IDB | Activa validación estricta de `Enter` (poesía, correos, código, JSON). |
| `TYPING_SESSION` | `session_id` | `UUID (PK)` | Cloud SQL / IndexedDB | Identificador único de cada sesión completada. |
| `TYPING_SESSION` | `guest_id` | `string` | IndexedDB / Cloud SQL | Identificador temporal de modo invitado para fusión tras login (`merge-guest`). |
| `TYPING_SESSION` | `gross_wpm` | `float` | Cloud SQL | Velocidad bruta: `(caracteres / 5) / minutos`. |
| `TYPING_SESSION` | `net_wpm` | `float` | Cloud SQL / Redis | Velocidad neta descontando errores no corregidos. |
| `TYPING_SESSION` | `accuracy_pct` | `float` | Cloud SQL | Porcentaje de precisión (`0.0` a `100.0`). |
| `TYPING_SESSION` | `integrity_score` | `float` | Cloud SQL / BigQuery | Puntaje antifraude IKI (`0.0` a `1.0`, umbral certificación `>= 0.85`). |
| `GHOST_TRACK` | `timeline_blob_uri` | `string` | Cloud Storage / SQL | URI del JSON compacto con timestamps para reproducir el *Ghost Caret*. |
| `SKILL_BADGE` | `open_badge_v3_payload` | `json` | Cloud SQL | Credencial estándar **Open Badges 3.0** para LinkedIn. |
| `SKILL_BADGE` | `signature_hash` | `string` | Cloud SQL | Firma criptográfica **Ed25519** verificable públicamente. |
| `CERTIFICATION_CHALLENGE` | `challenge_id` | `UUID (PK)` | Cloud SQL (`certification_challenges`) | Nonce de un solo uso con `expires_at` y `consumed_at` para certificar (`ADR-0005`). |
| `WEAK_KEY_PROFILE` | `bigram_key` | `string` | BigQuery → Cloud SQL | Par de teclas/símbolos problemático (ej. `"qu"`, `"{}"`, `"ñ+a"`). |
| `WEAK_KEY_PROFILE` | `avg_iki_ms` | `float` | BigQuery → Cloud SQL | Latencia promedio del usuario en ese bigrama. |

---

## 4. Contratos de Endpoints API (`services/api-go` — OpenAPI v1)

| Método | Ruta | Auth | Request / Query clave | Response principal |
| :---: | :--- | :---: | :--- | :--- |
| `GET` | `/healthz` | Pública | — | Estado de salud del servicio (`status: "ok"`, `service: "api-go"`, `update_time`) para sondas Cloud Run |
| `GET` | `/v1/capsules` | Pública (CDN) | `?track=&lang=&difficulty=` | Lista de `ContentCapsule[]` cacheadas |
| `GET` | `/v1/users/me/dashboard` | JWT requerido | — | Historial WPM/precisión, avance por Track, `recent_sessions[]` (últimas 20 sesiones desde PostgreSQL), `WEAK_KEY_PROFILE` y estado de Badge |
| `POST` | `/v1/auth/merge-guest` | JWT requerido | `{ guest_id, sessions[], profile }` | `200 OK` idempotente (ACID: `UPSERT keyboard_profiles` → `INSERT typing_sessions ON CONFLICT DO NOTHING`) |
| `POST` | `/v1/sessions` | JWT requerido | `{ session, keystroke_batch[] }` | `202 Accepted` idempotente por `session_id` UUID |
| `GET` | `/v1/ghosts/{capsuleId}` | JWT / Pública | `capsuleId` | `GhostTrack` (`net_wpm`, `timeline_blob_uri`) |
| `POST` | `/v1/certifications/challenges` | JWT requerido | `{ track_type, profile_id }` | `201 Created` (`challenge_id`, `capsule_id`, `expires_at`) |
| `POST` | `/v1/certifications/challenges/{challengeId}/consume` | JWT requerido | `challengeId` | `200 OK` (consumo atómico único) · `409 Conflict` si ya usado/expirado/otro usuario |
| `POST` | `/v1/certifications/verify` | JWT + Challenge | `{ challenge_id, keystroke_batch[] }` | `201 Created` (`badge_id`, `public_verify_url`) · `409 Conflict` si consumido/expirado |
| `GET` | `/v1/badges/{badgeId}/verify` | Pública | `badgeId` | Verificación Ed25519 + métricas públicas del `SkillBadge` |
| `GET` | `/v1/orgs` | JWT requerido | — | Lista de organizaciones B2B del usuario autenticado con su rol RBAC (`owner\|admin\|instructor\|member`) |
| `POST` | `/v1/orgs` | JWT requerido | `{ slug, display_name, plan_tier }` | `201 Created` (`org_id`, `role: "owner"`) |
| `POST` | `/v1/orgs/{orgId}/members` | JWT + RBAC (`owner\|admin`) | `{ user_id, display_name, email, role }` | `201 Created` miembro agregado · `403 Forbidden` si rol insuficiente |
| `GET` | `/v1/orgs/{orgId}/analytics` | JWT + RBAC (`owner\|admin\|instructor`) | `orgId` | KPIs agregados del tenant, `top_weak_bigrams[]` y `members[]` · `403 Forbidden` ante acceso cruzado o `member` |

---

## 5. Variables de Entorno y Secretos de Infraestructura (GCP Polistack)

| Variable | Servicio | Origen en GCP | Descripción |
| :--- | :--- | :--- | :--- |
| `APP_ENV` | Todos | Cloud Run Env | Entorno activo (`dev`, `staging`, `prod`). |
| `PORT` | `api-go` | Cloud Run Env | Puerto HTTP de escucha del servidor Go (default `8080`). |
| `GCP_PROJECT_ID` | `api-go`, `analytics-py` | Cloud Run Env | ID del proyecto en Google Cloud Platform. |
| `CLOUD_SQL_DSN` | `api-go`, `analytics-py` | **Secret Manager** | Cadena de conexión segura a Cloud SQL PostgreSQL. |
| `REDIS_URL` | `api-go` | **Secret Manager** | Endpoint de Memorystore Redis (leaderboards y caché). |
| `PUBSUB_TOPIC_KEYSTROKES` | `api-go` | Cloud Run Env | Nombre del tópico Pub/Sub para ingesta asíncrona de pulsaciones (`KeystrokeTelemetryEnvelope` v1.0.0: `schema_version`, `session_id`, `event_count`, `publish_time`, `events[]`, 0 PII). |
| `PUBSUB_EMULATOR_HOST` | `api-go`, `analytics-py` | Docker Compose Env *(local)* | Host del emulador local Cloud Pub/Sub (`pubsub-emulator:8085`) equivalente 1:1 a GCP Pub/Sub REST v1 (`T-38`, `T-39`). |
| `PUBSUB_SUBSCRIPTION_ANALYTICS` | `analytics-py` | Cloud Run Job / Docker Env | Suscripción pull consumida por `services/analytics-py` (`keystroke-events-analytics-sub`, `T-39`). |
| `LOCAL_OLAP_JSONL_PATH` | `analytics-py` | Docker Compose Env *(local)* | Ruta del archivo NDJSON local (`LocalJsonlOlapSink`) equivalente a BigQuery `keystroke_events` (`T-39`). |
| `BQ_DATASET_TELEMETRY` | `analytics-py` | Cloud Run Env | Dataset de BigQuery donde viven `keystroke_events`. |
| `IDENTITY_PLATFORM_AUDIENCE` | `api-go` | Cloud Run Env | Audiencia esperada para validar tokens JWT de OAuth. |
| `FIREBASE_AUTH_EMULATOR_HOST` | `api-go` | Docker Compose Env *(local)* | Host del emulador local Firebase Auth (`firebase-auth:9099`) equivalente 1:1 a GCP Identity Platform (`8026dae`). |
| `BADGE_ED25519_PRIVATE_KEY` | `api-go` | **Secret Manager** | Llave privada Ed25519 para firmar credenciales **Open Badges 3.0**. |
| `CDN_PUBLIC_BASE_URL` | `apps/web`, `analytics-py` | Cloud Run / Vite Env | URL base de Cloud CDN para cápsulas de texto y *ghosts*. |
| `CDN_BUCKET_NAME` | `analytics-py` | Cloud Run Job Env | Bucket de Cloud Storage donde el curador diario (`T-40`) publica cápsulas `.json` hacia Cloud CDN. |
| `MIN_INTEGRITY_SCORE` | `api-go`, `analytics-py` | Cloud Run Env | Umbral mínimo antifraude IKI para emitir badge (default `0.85`). |

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Baseline | Inventario canónico Contract-First: Enums, DTOs del Core, Entidades SQL/BQ/IDB, Endpoints API v1 y Variables GCP. |
| `v1.0.1` | 2026-12-30 | Baseline | Agregados campos `avancePct` (Dataflow `#13`) y `challenge_id` (`ADR-0005` / STRIDE `#12`). |
| `v1.0.2` | 2026-12-30 | Baseline | Agregada convención singular/plural, entidad `CERTIFICATION_CHALLENGE` y endpoint `POST /v1/certifications/challenges` tras auditoría de ADRs. |
| `v1.0.3` | 2026-12-30 | Baseline | Cerrados los 5 hallazgos ATAM: `GET /v1/users/me/dashboard`, `409 Conflict`, idempotencia y orden ACID en `merge-guest`. |
| `v1.0.4` | 2026-12-30 | Baseline | Agregados `everErrored`, `cpm`, `correctedErrors` y `uncorrectedErrors` al Core (`BUG-005` — preservación de errores tras `Backspace` y métricas estándar). |
| `v1.0.5` | 2026-12-31 | Baseline | Sincronizado con `services/api-go` (`8026dae`): documentado endpoint `/healthz` y variable `FIREBASE_AUTH_EMULATOR_HOST` para emulador Auth local. |
| `v1.0.6` | 2026-12-31 | Baseline | Sincronizado con `services/api-go` (`34e1e0d` / `BUG-012`): documentado campo aditivo `recent_sessions[]` en `GET /v1/users/me/dashboard` y logging JSON estructurado (0 tokens/PII). |
| `v1.0.7` | 2026-12-31 | Baseline | Sincronizado con `T-38`: documentado `PUBSUB_EMULATOR_HOST` (Docker local) y sobre `KeystrokeTelemetryEnvelope` (`0` PII) en `PUBSUB_TOPIC_KEYSTROKES`. |
| `v1.0.8` | 2026-12-31 | Baseline | Hardening GCP de `PubSubTelemetryPublisher` (`9684c82`): caché de token OAuth2 (Cloud Run Metadata Server) y reintentos acotados ante `5xx`/`429` (`8/8` tests Go). |
| `v1.0.9` | 2026-12-31 | Baseline | Sincronizado con `T-39` (`85ea55b`): agregadas variables de `services/analytics-py` (`PUBSUB_SUBSCRIPTION_ANALYTICS`, `LOCAL_OLAP_JSONL_PATH`) e hidratación de `weak_keys[]` desde `weak_key_profiles` en `api-go`. |
| `v1.0.10` | 2026-12-31 | Baseline | Sincronizado con `T-41` (`f1f39c2`): implementado `GET /v1/ghosts/{capsuleId}` (`GhostTrackResponse` con `keyframes[]` + `Cache-Control: max-age=300`) en `api-go`. |
| `v1.0.11` | 2026-12-31 | Baseline | Sincronizado con `T-42` (`ce0e8df`): implementados `POST /v1/certifications/challenges` (`201 Created`) y consumo atómico SQL (`409 Conflict` anti-replay) en `api-go`. |
| `v1.0.12` | 2026-12-31 | Baseline | Sincronizado con `T-43` (`a58fb9c`): implementados `POST /v1/certifications/verify` (`201 Created` / `422 Unprocessable Entity` anti-bot IKI + firma Ed25519 Open Badges 3.0) y `GET /v1/badges/{badgeId}/verify` público (`0` PII, JSON canónico sobre PostgreSQL `JSONB`). |
| `v1.0.13` | 2026-12-31 | Baseline | Sincronizado con `T-44` (`9aeb477`, cierre Fase 2 `v1.1.0`): campo aditivo `badges[]` en `GET /v1/users/me/dashboard` y auditor batch IKI (`--audit-iki` / `--audit-stdin`) en `services/analytics-py`. |
| `v1.0.14` | 2026-12-31 | Baseline | Hardening Contract-First: sincronizados `POST /v1/certifications/challenges/{challengeId}/consume`, `PORT` y `CDN_BUCKET_NAME` con `services/api-go`, `services/analytics-py` y `contracts/openapi/v1.yaml` (`v1.1.0`). |
| `v1.0.15` | 2027-01-01 | Baseline | Sincronizado con `T-49` (Fase 4 B2B Multi-tenancy + RBAC): tablas `organizations` y `organization_members` en `001_init.sql` y 4 endpoints `/v1/orgs*` en `openapi/v1.yaml` (`v1.2.0`). |
| `v1.0.16` | 2027-01-02 | Baseline | **FASE-A DevSecOps (`govulncheck`):** actualizado `services/api-go/Dockerfile` y `ci.yml` a Go `1.27` (`golang:1.27-alpine`), eliminando 40 CVEs de stdlib Go 1.23 (`govulncheck ./...` → `No vulnerabilities found`, `14/14` tests Go PASS). |
| `v1.0.17` | 2027-01-02 | Baseline | Homologado `services/api-go/go.mod` (`go 1.27`), `docker-compose.yml`, Runbook y bloque `Toolchain Oficial` en `AGENTS.md`. |
