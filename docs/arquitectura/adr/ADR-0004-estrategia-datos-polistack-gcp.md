# ADR-0004: Estrategia de Persistencia Polistack en GCP (IndexedDB + Cloud SQL + Redis + Pub/Sub → BigQuery + CDN)

* **Status:** `Accepted`
* **Version:** `v1.0.0`
* **Authors:** `Roberto_Garcia / Equipo Arquitectura`
* **Date:** `2026-12-30`

## Context
Una sola sesión de mecanografía de 1 minuto a 80 WPM genera ~400 eventos de pulsación (`KeystrokeEvent`). Almacenar cada pulsación individual directamente en una base relacional transaccional saturaría Cloud SQL al escalar, mientras que depender únicamente de NoSQL dificultaría las consultas relacionales de usuarios, perfiles, cápsulas y credenciales verificables.

## Requirements
* **Functional:** Soportar modo *Guest* y *offline-first*, persistencia ACID de usuarios/sesiones/badges, entrega ultrarrápida de textos públicos y analítica masiva de pulsaciones/bigramas.
* **Non-Functional:** Cero impacto de la analítica sobre las escrituras transaccionales, durabilidad de sesiones sin conexión y control estricto de costos en GCP.
* **Constraints:** Los datos deben cumplir la separación de propiedad definida en `modelo-datos-erd.md`.

## Considered Options
1. **Solo Cloud SQL (PostgreSQL) para todo (incluyendo cada keystroke):**
   * *Pros:* Arquitectura simple de un solo motor.
   * *Cons:* Crecimiento explosivo de tablas de pulsaciones, alto costo de IOPS y degradación de consultas transaccionales.
2. **Solo Firestore (NoSQL):**
   * *Pros:* Escalado automático sencillo.
   * *Cons:* Costo alto por millones de lecturas/escrituras de keystrokes y consultas analíticas limitadas para bigramas.
3. **Persistencia Polistack por patrón de acceso:**
   * **IndexedDB** (cliente: *Guest*, caché de cápsulas y cola *offline*).
   * **Cloud SQL PostgreSQL** (fuente de verdad transaccional: `USER`, `KEYBOARD_PROFILE`, `CONTENT_CAPSULE`, `TYPING_SESSION`, `SKILL_BADGE`).
   * **Cloud Storage + Cloud CDN** (cápsulas públicas y blobs JSON de `GHOST_TRACK`).
   * **Pub/Sub → BigQuery** (ingesta asíncrona y analítica masiva de `KEYSTROKE_EVENT_BQ`).
   * **Memorystore Redis** (Fase 2–3: leaderboards y caché caliente).

## Decision
Adoptamos la **Opción 3** (Persistencia Polistack) activando los componentes de forma progresiva por fase (en MVP: IndexedDB + Cloud SQL + Cloud Storage/CDN; en Fase 2: Pub/Sub → BigQuery; en Fase 3: Memorystore Redis).

### Rationale
Cada motor maneja exactamente el patrón de carga para el que fue diseñado, manteniendo costos de MVP mínimos y una ruta de escalado sin migraciones traumáticas.

## Consequences
* **Positive:** Alta resiliencia (*offline-first*), consultas analíticas baratas en BigQuery y latencia mínima en entrega de textos vía CDN.
* **Negative / Trade-offs:** Consistencia eventual entre el fin de sesión y la actualización del `WEAK_KEY_PROFILE` (aceptable porque el resumen de sesión es inmediato en cliente).
