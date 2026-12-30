# Entregable Técnico — User Happy Path (Landing Page → Sesión → Login → Retención → Badge LinkedIn)

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.0.0`  
**Estado:** `Baseline`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-30`  
**Principio UX:** *Try-before-Login* (cero fricción). El usuario puede escribir su primera cápsula en menos de 5 segundos al entrar a la Landing Page en modo **Invitado (Guest)** y convertir su progreso a cuenta autenticada justo en el momento de mayor valor (*Aha! Moment*).

---

## 1. Diagrama del Happy Path Completo (End-to-End)

```mermaid
%%{init: {'layout': 'elk', 'flowchart': {'curve': 'linear', 'nodeSpacing': 40, 'rankSpacing': 55}}}%%
flowchart TD
    %% =========================================================
    %% 1. LANDING PAGE Y ENTRADA SIN FRICCION
    %% =========================================================
    subgraph S1["1. Descubrimiento — Landing Page (Cloud CDN)"]
        U1["Usuario entra a Landing Page"]
        U2["Propuesta clara + Mini-Board interactivo en vivo\n(Empieza a escribir sin crear cuenta)"]
        U3{"¿El usuario elige iniciar sesión ya o probar primero?"}
        U1 --> U2 --> U3
    end

    %% =========================================================
    %% 2. CONFIGURACION RAPIDA EN MODO GUEST
    %% =========================================================
    subgraph S2["2. Onboarding Instantáneo (Guest Mode — Local-First)"]
        G1["Detección / confirmación en 1 clic:\nTeclado físico (ANSI / ISO / JIS) + Idioma (ES / EN)"]
        G2["Selección de Track inicial:\nProgresivo | Noticias/Correos | Código (C/C++/Lisp) | JSON/AI Agents"]
        G3["Carga de 1ra Cápsula desde CDN/IndexedDB"]
        G1 --> G2 --> G3
    end

    %% =========================================================
    %% 3. EXPERIENCIA CORE EN EL BOARD (< 16 ms)
    %% =========================================================
    subgraph S3["3. Sesión de Práctica en el Board (< 16 ms)"]
        B1["Typing Engine (TS/WASM)\nValidación en tiempo real + Caret fluido + Teclado visual"]
        B2["Completa la cápsula (30-60 seg)"]
        B3["Momento ¡Ajá! — Resumen Inmediato\nWPM Neto, Precisión, Teclas lentas (IKI) y Mapa de calor"]
        B1 --> B2 --> B3
    end

    %% =========================================================
    %% 4. CONVERSION SUAVE A LOGIN / CUENTA
    %% =========================================================
    subgraph S4["4. Login y Fusión de Progreso (Identity Platform + API Go)"]
        A1{"¿Desea guardar progreso, activar Ghost o certificar?"}
        A2["Continúa practicando en Modo Guest\n(Guardado local en IndexedDB)"]
        A3["Login en 1 clic\n(Google / GitHub / Email — Identity Platform)"]
        A4["Fusión automática (Merge)\nSesiones Guest de IndexedDB -> Cloud SQL (API Go)"]
        A1 -- "Ahora no" --> A2 --> G2
        A1 -- "Sí, guardar / continuar" --> A3 --> A4
    end

    %% =========================================================
    %% 5. RETENCION DIARIA Y CRECIMIENTO ORGANICO
    %% =========================================================
    subgraph S5["5. Dashboard, Hábito Diario y Certificación LinkedIn"]
        D1["Dashboard Personalizado\nProgreso por Tracks + Playlist diaria (Noticias, Correos, Poesía, Código)"]
        D2["Práctica Adaptativa + Reto contra Ghost propio\n(Bigramas débiles generados por analytics-py)"]
        D3{"¿Alcanza hito de velocidad y precisión?"}
        D4["Sesión en Modo Certificación\n(Paste bloqueado + Telemetría antifraude IKI)"]
        D5["Validación en GCP -> Emisión de Badge Open Badges 3.0\n+ URL pública de verificación"]
        D6["Publicar en LinkedIn (1 clic)\n-> Atrae nuevos usuarios orgánicos a la Landing"]

        D1 --> D2 --> D3
        D3 -- "Aún entrenando" --> D1
        D3 -- "Sí, certificar habilidad" --> D4 --> D5 --> D6
        D6 -. "Growth Loop orgánico" .-> U1
    end

    U3 -- "Probar ahora (Happy Path principal)" --> G1
    U3 -- "Ya tengo cuenta (Login directo)" --> A3
    G3 --> B1
    B3 --> A1
    A4 --> D1
```

---

## 2. Secuencia Técnica: Fusión *Guest → Usuario Autenticado* y Emisión de Badge

```mermaid
sequenceDiagram
    autonumber
    participant User as Usuario
    participant Web as App Web (SolidJS + IDB)
    participant Auth as GCP Identity Platform
    participant API as API Go (Cloud Run)
    participant DB as Cloud SQL / Pub/Sub
    participant LI as LinkedIn / URL Pública

    User->>Web: Entra a Landing y completa 1ra cápsula (Guest)
    Web->>Web: Guarda sesión + keystrokes en IndexedDB (guestId)
    Web-->>User: Muestra WPM Neto, Precisión y CTA "Guardar progreso"

    User->>Auth: Clic en "Continuar con Google / GitHub"
    Auth-->>Web: Devuelve JWT verificado
    Web->>API: POST /v1/auth/merge-guest (JWT + sesiones de IndexedDB)
    API->>DB: Crea/recupera perfil + migra historial Guest + publica Pub/Sub
    API-->>Web: 200 OK (Perfil + Track recomendado + Ghost inicial)
    Web-->>User: Abre Dashboard personalizado con su historial intacto

    Note over User,LI: Fase 2 — Validación de Habilidad (LinkedIn Badge)
    User->>Web: Completa sesión en Modo Certificación (sin paste)
    Web->>API: POST /v1/certifications/verify (JWT + KeystrokeBatch IKI)
    API->>DB: Valida cadencia antifraude + emite Open Badge 3.0 firmado
    API-->>Web: 201 Created (badgeId + publicVerifyUrl + LinkedIn Share URL)
    User->>LI: Publica Badge verificable en su perfil de LinkedIn
```

---

## 3. Decisiones Clave de Diseño en el Happy Path

1. **Sin muro de registro en la Landing:** Un usuario que quiere probar su teclado o velocidad abandona si le pides email antes de escribir una sola letra. El *Try-before-Login* maximiza la activación.
2. **Migración sin pérdida de datos (*Guest Merge*):** Las sesiones hechas como invitado en `IndexedDB` se suben y asocian automáticamente a la cuenta al hacer login, evitando la frustración de "empezar de cero".
3. **Detección transparente de teclado (ANSI/ISO):** En la primera interacción ya validamos si el usuario tiene teclado ISO o ANSI y si escribe en español o inglés, reduciendo errores falsos desde el segundo 1.
4. **Cierre en *Growth Loop*:** El camino feliz no termina en "terminaste tu lección", sino en un **resultado compartible y verificable** (Badge en LinkedIn) que vuelve a alimentar el tráfico hacia la Landing Page.

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Baseline | Happy path inicial desde Landing Page (Guest Mode → Login Merge → Dashboard → Open Badges 3.0 LinkedIn). |
