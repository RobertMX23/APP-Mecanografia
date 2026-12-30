# Entregable Técnico (#12) — Modelo de Seguridad y Antifraude IKI (Threat Model STRIDE para Open Badges 3.0)

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.0.1`  
**Estado:** `Baseline`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-30`  
**Fase:** Diseño y Planeación de Arquitectura (SWEBOK — Software Security & Quality)  
**Propósito:** Blindar la credibilidad de los **Badges verificables para LinkedIn** (`SkillBadge`) y de los rankings, mitigando fraude de entrada (*copy-paste*, bots, macros de hardware/software y manipulación de API) sin introducir latencia en el loop `< 16 ms`.

---

## 1. Diagrama de Amenazas y Defensa en Profundidad (`flowchart TD`)

```mermaid
%%{init: {'layout': 'elk', 'flowchart': {'curve': 'linear', 'nodeSpacing': 40, 'rankSpacing': 55}}}%%
flowchart TD
    %% =========================================================
    %% VECTORES DE AMENAZA (STRIDE)
    %% =========================================================
    subgraph Threats["Vectores de Amenaza (Atacantes / Tramposos)"]
        A1["T1: Copy-Paste / Autocompletado\nPegar texto en el Board"]
        A2["T2: Bots y Macros de Teclado\nScripts que envían teclas a velocidad inhumana\no con intervalos artificialmente constantes"]
        A3["T3: Manipulación de Payload HTTP\nEditar JSON de POST /v1/sessions\npara falsificar WPM = 250"]
        A4["T4: Replay / Spoofing de Identidad\nReenviar sesiones viejas o falsificar JWT"]
        A5["T5: Falsificación de Constancia LinkedIn\nAlterar imagen o URL de verificación"]
    end

    %% =========================================================
    %% CAPAS DE DEFENSA EN PROFUNDIDAD
    %% =========================================================
    subgraph DefClient["Defensa Capa 1 — Cliente (InputAdapter + IntegrityEvaluator)"]
        C1["Bloqueo de eventos paste / drop\n+ Verificación event.isTrusted == true"]
        C2["Muestreo IKI de alta resolución\n(performance.now() en cada pulsación)\nSin bloquear el loop < 16 ms"]
    end

    subgraph DefEdge["Defensa Capa 2 — Borde GCP (Cloud Armor + Identity Platform)"]
        E1["Cloud Armor WAF + Rate Limiting\nBloqueo de tráfico automatizado / IPs abusivas"]
        E2["Validación estricta de JWT (OAuth)\n+ Nonce / Challenge de sesión de certificación"]
    end

    subgraph DefServer["Defensa Capa 3 — Backend Polistack (api-go + analytics-py)"]
        S1["Re-cálculo Server-Side en api-go\nNunca confiar en el WPM enviado por el cliente;\nrecalcular desde KeystrokeBatch + Challenge ID"]
        S2["Auditoría Estadística IKI (analytics-py)\n1. IKI mínimo fisiológico (> 15-20 ms sostenido)\n2. Varianza humana de cadencia (descarta macros constantes)\n3. Coherencia de physicalCode vs layout ANSI/ISO"]
        S3{"¿integrity_score >= 0.85?"}
        S4["Firma Criptográfica Ed25519\nEmisión de Open Badge 3.0 + signature_hash\n(Llave privada en GCP Secret Manager)"]
        S5["Rechazar Certificación\nRegistrar evento en auditoría (BigQuery)\nsin exponer umbrales internos"]
    end

    subgraph DefVerify["Defensa Capa 4 — Verificación Pública (LinkedIn)"]
        V1["GET /v1/badges/{badgeId}/verify\nVerifica firma Ed25519 + hash contra Cloud SQL\nMuestra métricas reales, fecha y layout"]
    end

    A1 --> C1 --> S1
    A2 --> C2 --> S2
    A3 --> E1 --> S1
    A4 --> E2 --> S1
    A5 --> V1

    S1 --> S2 --> S3
    S3 -- "Sí (Sesión humana verificada)" --> S4 --> V1
    S3 -- "No (Anomalía detectada)" --> S5
```

---

## 2. Matriz STRIDE y Controles Técnicos por Capa

| Categoría STRIDE | Amenaza concreta | Control preventivo / detectivo | Capa responsable |
| :--- | :--- | :--- | :--- |
| **Spoofing** | Suplantar cuenta de otro usuario o enviar sesiones anónimas / duplicadas como certificadas. | JWT validado por **Identity Platform** + `challenge_id` consumido atómicamente en SQL (`WHERE consumed_at IS NULL AND expires_at > NOW()`, retornando `409 Conflict` ante *race conditions*). | Edge + `api-go` |
| **Tampering** | Alterar `net_wpm` o `accuracy_pct` en DevTools antes de hacer `POST /v1/sessions`. | **Zero-Trust en métricas:** `api-go` recalcula WPM y precisión directamente a partir de `KeystrokeBatch` y la cápsula original. | `api-go` |
| **Tampering** | Falsificar una constancia o captura de pantalla para LinkedIn. | Credencial **Open Badges 3.0** firmada con **Ed25519** (llave en **Secret Manager**) y verificable en `GET /v1/badges/{badgeId}/verify`. | `api-go` + Secret Manager |
| **Repudiation / Fraud** | Uso de macros de teclado o bots de navegador (`dispatchEvent`). | Chequeo de `event.isTrusted`, bloqueo de `paste` y análisis estadístico de **varianza IKI** (los humanos tienen micro-variaciones naturales por dedo/bigrama; los bots tienen varianza artificialmente plana o IKI < 15 ms). | Cliente + `analytics-py` |
| **Denial of Service** | Inundar `POST /v1/sessions` o `/v1/certifications/verify` con peticiones basura. | **Cloud Armor** (rate limiting por IP/usuario) + cuota máxima de intentos de certificación por hora. | GCP Edge |
| **Information Disclosure** | Exponer correos o historial privado de pulsaciones en endpoints públicos. | La URL pública de verificación solo expone: nombre elegido, WPM neto, precisión, track, layout (`ANSI/ISO`) y fecha; nunca email ni keystrokes crudos. | `api-go` |

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Baseline | Threat Model STRIDE, re-cálculo server-side, auditoría estadística IKI y firma Ed25519 para Open Badges 3.0. |
| `v1.0.1` | 2026-12-30 | Baseline | Agregado consumo atómico SQL de `challenge_id` y respuesta `409 Conflict` ante *race conditions* (cierre hallazgo ATAM). |
