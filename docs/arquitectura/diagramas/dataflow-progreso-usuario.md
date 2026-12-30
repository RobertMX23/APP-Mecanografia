# Entregable Técnico (#13) — Dataflow de Variables y Progreso del Usuario (Ejercicio → Dashboard → Base de Datos)

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.0.1`  
**Estado:** `Baseline`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-30`  
**Categoría:** `4. Arquitectura de Datos (ERD & Dataflow)`  
**Fase:** Diseño y Planeación de Arquitectura (TOGAF Data / Google Cloud Dataflow)  
**Propósito:** Mostrar el flujo exacto de datos y mutación de variables desde que el usuario teclea un ejercicio (ej. `jjj `) hasta que se reflejan su avance, aciertos, errores, WPM y teclas débiles en el **Dashboard** y en las **bases de datos polistack (IndexedDB, Cloud SQL y BigQuery)**.

---

## 1. Diagrama Dataflow: Ejercicio `jjj` → Variables en Vivo → Dashboard → Bases de Datos

```mermaid
%%{init: {'layout': 'elk', 'flowchart': {'curve': 'linear', 'nodeSpacing': 40, 'rankSpacing': 55}}}%%
flowchart TB
    %% =========================================================
    %% 1. EJERCICIO ACTIVO (PULSACION DE TECLA)
    %% =========================================================
    subgraph Step1["1. Entrada del Ejercicio (ej. cápsula: 'jjj kkk')"]
        K1["Tecla pulsada: 'j'\nphysicalCode: 'KeyJ'\ntimestampMs: performance.now()"]
    end

    %% =========================================================
    %% 2. MUTACION DE VARIABLES EN MEMORIA (< 16 ms)
    %% =========================================================
    subgraph Step2["2. Estado en Memoria — TypingEngine (O(1) | 0 Red)"]
        V1["Validación vs targetGraphemes[caretIndex]\ncharStates[i] = 1 (CORRECTO) o 2 (ERROR)\ncaretIndex = caretIndex + 1"]
        V2["Cálculo en Vivo de Métricas\navancePct = (caretIndex / graphemeCount) * 100\naccuracyPct = (aciertos / totalPulsaciones) * 100\ngrossWpm / netWpm / ikiMs = t_now - t_prev"]
        V3["Buffer de Telemetría\nkeystrokes.push(KeystrokeEvent)\nConteo local por physicalCode y bigrama"]
        V1 --> V2 --> V3
    end

    %% =========================================================
    %% 3. ACTUALIZACION INMEDIATA EN UI Y DASHBOARD LOCAL
    %% =========================================================
    subgraph Step3["3. Vista en Tiempo Real (SolidJS + IndexedDB)"]
        U1["Board & HUD en Vivo\nBarra de avance %, WPM actual,\nPrecisión %, Racha y Caret"]
        U2["Resumen al Terminar Cápsula\nMapa de calor de teclas lentas (IKI)\ny avance acumulado del Track"]
        IDB[("IndexedDB (Offline / Guest)\nGuarda TYPING_SESSION local\ny cola pendiente de sincronización")]
    end

    %% =========================================================
    %% 4. PERSISTENCIA Y ANALITICA EN GCP (ASINCRONO)
    %% =========================================================
    subgraph Step4["4. Pipeline de Datos en GCP (POST /v1/sessions)"]
        API["services/api-go (Cloud Run)\nRecalcula WPM/Precisión server-side\nValida integrity_score (IKI)"]
        SQL[("Cloud SQL (PostgreSQL)\nINSERT TYPING_SESSION\nUPDATE progreso de Track del USER")]
        PS[["Cloud Pub/Sub\nTópico: keystrokes-raw"]]
        BQ[("BigQuery\nINSERT KEYSTROKE_EVENT_BQ\n(Particionado por fecha)")]
        PY["services/analytics-py (Cloud Run Job)\nAgrega avg_iki_ms y error_rate por bigrama\nActualiza WEAK_KEY_PROFILE en Cloud SQL"]
    end

    %% =========================================================
    %% 5. RETROALIMENTACION AL PERFIL Y DASHBOARD
    %% =========================================================
    subgraph Step5["5. Dashboard del Perfil del Usuario"]
        DASH["Dashboard Personalizado\n• Historial de WPM y Precisión por fecha\n• % de avance por Track (Progresivo / Código / AI)\n• Top teclas/bigramas débiles a reforzar\n• Elegibilidad para Badge LinkedIn"]
    end

    K1 --> V1
    V2 --> U1
    V3 -- "caretIndex == graphemeCount" --> U2
    U2 --> IDB
    IDB -- "Sync asíncrono (con red)" --> API
    API --> SQL
    API --> PS --> BQ --> PY --> SQL
    SQL -- "GET /v1/users/me/dashboard" --> DASH
    U2 -. "Actualización optimista inmediata" .-> DASH
```

---

## 2. Trazabilidad de Campos (Variable en Cliente → Columna en Base de Datos → Indicador en Dashboard)

| Variable en Runtime (`typing-engine`) | Qué mide | Dónde se guarda | Qué muestra en el Dashboard |
| :--- | :--- | :--- | :--- |
| `caretIndex / graphemeCount` | Progreso instantáneo en la cápsula (`jjj kkk`) | Estado en memoria → `TYPING_SESSION` | Barra de avance (`%` completado del ejercicio y del Track). |
| `charStates[]` (`1=OK, 2=ERR, 3=CORR`) | Exactitud por carácter y correcciones | `TYPING_SESSION.accuracy_pct` (Cloud SQL) | Porcentaje de precisión bruta y neta por sesión. |
| `grossWpm` / `netWpm` | Velocidad bruta y neta (descontando errores) | `TYPING_SESSION` (Cloud SQL) + Redis | Gráfica histórica de evolución de velocidad (WPM). |
| `ikiMs` + `physicalCode` | Milisegundos entre teclas y tecla física ANSI/ISO | `KEYSTROKE_EVENT_BQ` (BigQuery vía Pub/Sub) | Mapa de calor del teclado y lista de teclas/bigramas lentos (`WEAK_KEY_PROFILE`). |
| `integrity_score` | Varianza humana de cadencia (antifraude) | `TYPING_SESSION` (Cloud SQL) | Elegibilidad para emitir **SkillBadge (Open Badges 3.0)** en LinkedIn. |

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Baseline | Dataflow end-to-end desde pulsación `jjj` hasta variables en memoria, IndexedDB, Cloud SQL, BigQuery y Dashboard del usuario. |
| `v1.0.1` | 2026-12-30 | Baseline | Referencia explícita al endpoint canónico `GET /v1/users/me/dashboard` (`openapi/v1.yaml v1.0.1`). |
