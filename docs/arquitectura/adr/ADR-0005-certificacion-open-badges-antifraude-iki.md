# ADR-0005: Certificación Verificable (Open Badges 3.0) y Antifraude por Telemetría IKI

* **Proyecto:** `APP-Mecanografia`
* **Status:** `Accepted`
* **Version:** `v1.0.3`
* **Authors:** `Roberto_Garcia / Equipo Arquitectura`
* **Date:** `2026-12-31`

## Context
Uno de los principales océanos azules y motor de crecimiento orgánico (*Growth Loop*) es permitir que los usuarios validen su habilidad de mecanografía (ej. *85 WPM Neto @ 98% en Español ISO* o *75 WPM en Código C++/JSON*) y publiquen una constancia verificable en **LinkedIn**. Si el sistema puede engañarse fácilmente con *copy-paste*, macros, *race conditions* o manipulando peticiones HTTP, la credencial pierde todo prestigio.

## Requirements
* **Functional:** Emitir `challenge_id` único (`POST /v1/certifications/challenges`), verificar y emitir credenciales estándar **Open Badges 3.0** (`POST /v1/certifications/verify`) con URL pública de verificación (`GET /v1/badges/{badgeId}/verify`) y botón de publicación en LinkedIn.
* **Non-Functional:** Protección contra *copy-paste*, bots, macros, *race conditions* y alteración de payloads (`NFR-07`: `100%` badges con `integrity_score >= 0.85` y firma Ed25519) sin afectar la latencia `< 16 ms` durante la escritura.
* **Constraints:** Privacidad garantizada (`NFR-08`): la URL pública nunca debe exponer el email del usuario ni sus pulsaciones crudas.

## Considered Options
1. **Generar solo una imagen PNG/PDF en el cliente con el WPM reportado por el navegador:**
   * *Pros:* Implementación trivial.
   * *Cons:* Trivialmente falsificable en DevTools; cero valor profesional en LinkedIn.
2. **Proctoring invasivo por cámara web:**
   * *Pros:* Alto nivel de disuasión.
   * *Cons:* Fricción extrema, problemas de privacidad y alto costo operativo.
3. **Zero-Trust Server-Side Síncrono en `api-go` + Consumo Atómico SQL + Auditoría Profunda Batch en `analytics-py` + Firma Ed25519 (Open Badges 3.0):**
   * *Pros:* Cero fricción para usuarios honestos; `api-go` emite un `challenge_id` único (`POST /v1/certifications/challenges`, tabla `certification_challenges`), lo consume atómicamente (`UPDATE certification_challenges SET consumed_at = NOW() WHERE challenge_id = $1 AND user_id = $2 AND consumed_at IS NULL AND expires_at > NOW() RETURNING capsule_id`, devolviendo **`409 Conflict`** ante *race conditions* o expiración), recalcula WPM y ejecuta la validación determinista IKI (`integrity_score >= 0.85`) **síncronamente en `< 50 ms`** para emitir el badge firmado con llave **Ed25519** (Secret Manager), mientras `analytics-py` (Cloud Run Job, `ADR-0003`) audita patrones profundos en BigQuery y recalibra umbrales offline.
   * *Cons:* Requiere mantener sincronizados los umbrales de varianza IKI entre `analytics-py` y `api-go`.

## Decision
Adoptamos la **Opción 3** conforme a `seguridad-antifraude-iki.md` (`v1.0.1`), `contracts/openapi/v1.yaml` (`v1.0.1`) y `contracts/sql/001_init.sql` (`v1.0.1`).

### Rationale
Combina estándar abierto internacional (**Open Badges 3.0**), protección atómica contra *race conditions* (`409 Conflict`), verificación criptográfica auditable y telemetría de cadencia humana (IKI) que ya recolectamos de forma nativa para el motor adaptativo.

## Consequences
* **Positive:** Credenciales confiables y diferenciadoras en LinkedIn, *growth loop* orgánico y protección sólida contra fraude y concurrencia.
* **Negative / Trade-offs:** Necesidad de monitorear falsos positivos en usuarios muy rápidos y rotar periódicamente llaves Ed25519 en Secret Manager.

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Accepted | Decisión inicial de Open Badges 3.0 + firma Ed25519 + auditoría IKI. |
| `v1.0.1` | 2026-12-30 | Accepted | Validación IKI determinista síncrona en `api-go` (`< 50 ms`) y auditoría profunda batch en `analytics-py` (`ADR-0003`). |
| `v1.0.2` | 2026-12-30 | Accepted | Consumo atómico SQL de `challenge_id` + respuesta `409 Conflict` (cierre ATAM `v1.0.1`). |
| `v1.0.3` | 2026-12-31 | Accepted | Verificación de implementación (`v1.1.0`): `services/api-go/internal/cert` (IKI `< 1 ms` + Ed25519 con JSON canónico para `JSONB`, `a58fb9c`), `BadgesView.tsx` y `iki_auditor.py` (`9aeb477`). |
