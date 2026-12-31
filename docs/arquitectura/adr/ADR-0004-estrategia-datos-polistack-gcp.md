# ADR-0004: Estrategia de Persistencia Polistack en GCP (IndexedDB + Cloud SQL + Redis + Pub/Sub → BigQuery + CDN)

* **Proyecto:** `APP-Mecanografia`
* **Status:** `Accepted`
* **Version:** `v1.0.5`
* **Authors:** `Roberto_Garcia / Equipo Arquitectura`
* **Date:** `2026-12-31`

## Context
Una sola sesión de mecanografía de 1 minuto a 80 WPM genera ~400 eventos de pulsación (`KeystrokeEvent`). Almacenar cada pulsación individual directamente en una base relacional transaccional saturaría Cloud SQL al escalar, mientras que depender únicamente de NoSQL dificultaría las consultas relacionales ACID de usuarios, perfiles, cápsulas, *challenges* de certificación y credenciales verificables.

## Requirements
* **Functional:** Soportar modo *Guest* y *offline-first*, persistencia ACID e idempotente de usuarios/perfiles/sesiones/challenges/badges, entrega ultrarrápida de textos públicos y analítica masiva de pulsaciones/bigramas.
* **Non-Functional:** Cero impacto de la analítica sobre escrituras transaccionales, `100%` durabilidad offline en `IndexedDB` (`NFR-05`), `RPO < 15 min / RTO < 1 h` (`NFR-06`) y control de costos (`NFR-09`).
* **Constraints:** Cumplir `contracts/sql/001_init.sql` (`v1.0.1`) y `modelo-datos-erd.md` (`v1.0.3`). Convención de nombres: **Entidad de dominio = Singular** (`User`, `TypingSession`), **Tabla SQL = Plural `snake_case`** (`users`, `typing_sessions`).

## Considered Options
1. **Solo Cloud SQL (PostgreSQL) para todo (incluyendo cada keystroke):**
   * *Pros:* Arquitectura simple de un solo motor.
   * *Cons:* Crecimiento explosivo de tablas de pulsaciones, alto costo de IOPS y degradación de consultas transaccionales.
2. **Solo Firestore (NoSQL):**
   * *Pros:* Escalado automático sencillo.
   * *Cons:* Costo alto por millones de lecturas/escrituras de keystrokes y consultas analíticas limitadas para bigramas.
3. **Persistencia Polistack por patrón de acceso:**
   * **IndexedDB** (cliente: *Guest*, caché de cápsulas y cola *offline* con idempotencia).
   * **Cloud SQL PostgreSQL** (fuente de verdad transaccional — 8 tablas en `001_init.sql`: `users`, `keyboard_profiles`, `content_capsules`, `typing_sessions`, `ghost_tracks`, `certification_challenges`, `skill_badges`, `weak_key_profiles`).
   * **Cloud Storage + Cloud CDN** (cápsulas públicas y blobs JSON de `ghost_tracks`).
   * **Pub/Sub → BigQuery** (ingesta asíncrona vía `TelemetryPublisherPort` y analítica masiva de `KEYSTROKE_EVENT_BQ`).
   * **Memorystore Redis** (Fase 2–3: leaderboards y caché caliente).

## Decision
Adoptamos la **Opción 3** (Persistencia Polistack) activando los componentes de forma progresiva por fase:
* **Fase 1 (MVP):** `IndexedDB` + `Cloud SQL` + `Cloud Storage/CDN` (`TelemetryPublisherPort` en modo ligero/log en `api-go`).
* **Fase 2 (V1.1):** Activación de **Cloud Pub/Sub → BigQuery** sobre `TelemetryPublisherPort` sin cambiar código de negocio.
* **Fase 3 (V2):** Activación de **Memorystore Redis** para rankings globales.

Contratos ACID obligatorios (cierre ATAM `v1.0.1`) y flujo condicional Guest/Login (`user-happy-path.md v1.1.0`):
1. **Entrada sin fricción (`U2`–`U3`):** El cliente ofrece acceso inmediato al tablero en Modo Guest **y** un botón visible **"Ya tengo cuenta"** en la barra superior (`TopBar`) para Login directo.
2. **Momento ¡Ajá! (`B3`–`A1`):** Al completar una cápsula en Modo Guest, el resumen muestra el CTA **"Guardar progreso (Iniciar sesión)"**.
3. **Merge condicional ACID (`A4`–`A5`):** En `POST /v1/auth/merge-guest`, solo se invoca si existen sesiones Guest en `IndexedDB`, ejecutando `UPSERT keyboard_profiles` antes de `INSERT typing_sessions` dentro de una misma transacción ACID. Tras login directo o merge exitoso, el cliente dirige al **Dashboard (`D1`)**.
4. **Idempotencia:** En `/v1/sessions` y `/v1/auth/merge-guest`, idempotencia vía `INSERT ... ON CONFLICT (session_id) DO NOTHING`.
5. **Política RBAC / Entitlements (*Metered Guest Trial*):**
   * **`guest` (Invitado):** Acceso libre a **1 cápsula de muestra** en tracks iniciales (`fundamentos`, `positivo`). Al completar la muestra (`>= 1` sesión), tanto **Siguiente cápsula** como **Repetir cápsula**, **Texto Personalizado**, **Repasar errores** y tracks avanzados (`poesia`, `correo`, `codigo`, `ai_agents`) muestran indicador 🔒 y abren el **Auth Gate** invitando a crear cuenta gratuita.
   * **`registered` (Usuario Autenticado):** Acceso completo a todos los tracks MVP, **Siguiente cápsula**, **Repasar errores**, **Texto Personalizado** y sincronización en `api-go`.

### Rationale
Cada motor maneja exactamente el patrón de carga para el que fue diseñado, manteniendo costos de MVP mínimos y una ruta de escalado sin migraciones traumáticas.

## Consequences
* **Positive:** Alta resiliencia (*offline-first*), cero duplicados en reintentos de red, consultas analíticas baratas en BigQuery y latencia mínima en entrega de textos vía CDN.
* **Negative / Trade-offs:** Consistencia eventual entre el fin de sesión y la actualización de `weak_key_profiles` (aceptable porque el resumen de sesión es inmediato en cliente).

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Accepted | Decisión inicial de persistencia polistack por patrón de acceso en GCP. |
| `v1.0.1` | 2026-12-30 | Accepted | Agregada `certification_challenges` (8 tablas SQL), convención singular/plural, contratos ACID/idempotencia ATAM y `TelemetryPublisherPort` (Fase 1 → Fase 2). |
| `v1.0.2` | 2026-12-30 | Accepted | Alineado explícitamente con `user-happy-path.md v1.1.0`: botón "Ya tengo cuenta" en `TopBar` (`U2/U3`), CTA "Guardar progreso" en Resumen Guest (`B3→A1`), merge condicional (`A4`) y redirección al Dashboard (`D1`). |
| `v1.0.3` | 2026-12-30 | Accepted | Formalizada política RBAC / Entitlements (*Metered Guest Trial*): límite de 1 cápsula de muestra para `guest` y bloqueo 🔒 con Auth Gate en Siguiente cápsula, Texto Personalizado, Repasar errores y tracks avanzados. |
| `v1.0.4` | 2026-12-30 | Accepted | Extendido bloqueo 🔒 de *Metered Guest Trial* a `repeat_capsule` (Repetir cápsula) una vez completada la muestra gratuita de `guest`. |
| `v1.0.5` | 2026-12-31 | Accepted | Sincronizado con `BUG-016` (`728c42e`): el cliente web consume `/v1/` same-origin vía reverse proxy Nginx hacia `api-go:8080` (paridad 1:1 con GCP Cloud Load Balancer y 0 conflictos IPv6 locales). |
