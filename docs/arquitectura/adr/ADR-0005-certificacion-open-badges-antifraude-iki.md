# ADR-0005: Certificación Verificable (Open Badges 3.0) y Antifraude por Telemetría IKI

* **Status:** `Accepted`
* **Version:** `v1.0.1`
* **Authors:** `Roberto_Garcia / Equipo Arquitectura`
* **Date:** `2026-12-30`

## Context
Uno de los principales océanos azules y motor de crecimiento orgánico (*Growth Loop*) es permitir que los usuarios validen su habilidad de mecanografía (ej. *85 WPM Neto @ 98% en Español ISO* o *75 WPM en Código C++/JSON*) y publiquen una constancia verificable en **LinkedIn**. Si el sistema puede engañarse fácilmente con *copy-paste*, macros o manipulando peticiones HTTP, la credencial pierde todo prestigio.

## Requirements
* **Functional:** Emitir credenciales estándar **Open Badges 3.0** con URL pública de verificación (`GET /v1/badges/{badgeId}/verify`) y botón de publicación en LinkedIn.
* **Non-Functional:** Protección contra *copy-paste*, bots, macros y alteración de payloads (Zero-Trust sobre métricas del cliente) sin afectar la latencia `< 16 ms` durante la escritura.
* **Constraints:** Privacidad garantizada: la URL pública nunca debe exponer el email del usuario ni sus pulsaciones crudas.

## Considered Options
1. **Generar solo una imagen PNG/PDF en el cliente con el WPM reportado por el navegador:**
   * *Pros:* Implementación trivial.
   * *Cons:* Trivialmente falsificable en DevTools; cero valor profesional en LinkedIn.
2. **Proctoring invasivo por cámara web:**
   * *Pros:* Alto nivel de disuasión.
   * *Cons:* Fricción extrema, problemas de privacidad y alto costo operativo.
3. **Zero-Trust Server-Side Síncrono en `api-go` + Auditoría Profunda Batch en `analytics-py` + Firma Ed25519 (Open Badges 3.0):**
   * *Pros:* Cero fricción para usuarios honestos; `api-go` emite un `challenge_id` único (`POST /v1/certifications/challenges`, tabla `certification_challenges`), recalcula WPM y ejecuta la validación determinista IKI (`integrity_score >= 0.85`) **síncronamente en `< 50 ms`** para emitir el badge firmado con llave **Ed25519** (Secret Manager), mientras `analytics-py` (Cloud Run Job, `ADR-0003`) audita patrones profundos en BigQuery y recalibra umbrales offline.
   * *Cons:* Requiere mantener sincronizados los umbrales de varianza IKI entre `analytics-py` y `api-go`.

## Decision
Adoptamos la **Opción 3** conforme al modelo de amenazas definido en `seguridad-antifraude-iki.md`.

### Rationale
Combina estándar abierto internacional (**Open Badges 3.0**), verificación criptográfica auditable y telemetría de cadencia humana (IKI) que ya recolectamos de forma nativa para el motor adaptativo.

## Consequences
* **Positive:** Credenciales confiables y diferenciadoras en LinkedIn, *growth loop* orgánico y protección sólida contra fraude.
* **Negative / Trade-offs:** Necesidad de monitorear falsos positivos en usuarios muy rápidos y rotar periódicamente llaves Ed25519 en Secret Manager.
