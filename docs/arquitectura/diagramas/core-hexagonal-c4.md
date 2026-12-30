# Entregable Técnico (#10) — C4 Nivel 3: Arquitectura Hexagonal del Núcleo (`typing-engine` + `keyboard-layouts`)

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.0.1`  
**Estado:** `Baseline`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-30`  
**Fase:** Diseño y Planeación de Arquitectura (SWEBOK — Component & Clean Architecture Design)  
**Regla de oro:** El núcleo de dominio (`packages/typing-engine` y `packages/keyboard-layouts`) tiene **cero dependencias de navegador (`window`, `document`, `fetch`)**. Todos los adaptadores dependen hacia adentro mediante contratos de puertos (*Dependency Inversion Principle*).

---

## 1. Diagrama C4 Nivel 3 — Arquitectura Hexagonal (Puertos y Adaptadores)

```mermaid
%%{init: {'layout': 'elk', 'flowchart': {'curve': 'linear', 'nodeSpacing': 40, 'rankSpacing': 55}}}%%
flowchart TB
    %% =========================================================
    %% ADAPTADORES DE ENTRADA (DRIVING ADAPTERS)
    %% =========================================================
    subgraph Driving["Adaptadores de Entrada (Driving Adapters — apps/web)"]
        DOMInput["DomInputAdapter\nEscucha keydown, composition, paste\nNormaliza eventos DOM -> KeyInputDTO"]
        UIController["BoardUIController (SolidJS)\nSelecciona track, perfil ANSI/ISO\ny dispara comandos de sesión"]
        TestHarness["Unit / TDD Test Runner (Vitest)\nPruebas puras sin navegador"]
    end

    %% =========================================================
    %% NUCLEO HEXAGONAL (DOMINIO PURO - 0 DOM / 0 RED)
    %% =========================================================
    subgraph Core["Núcleo Hexagonal Puro (TS FSM en Fase 1 -> Rust/WASM en Fase 3)"]
        subgraph InPorts["Puertos de Entrada (Inbound Ports)"]
            SessionPort["SessionControllerPort\nloadSession() | processKeyInput()\nhandleBackspace() | pause() | finalizeSession()"]
        end

        subgraph Domain["Dominio & Casos de Uso (packages/typing-engine)"]
            FSM["SessionStateMachine\nIDLE -> READY -> TYPING <-> COMPOSING -> COMPLETED"]
            Validator["GraphemeValidator\nNFC / ASCII 32-126 / Dead Keys\nPolíticas: flow | strict | diacritic-tolerant"]
            Metrics["MetricsCalculator\nWPM Bruto/Neto, Precisión, IKI, Bigramas"]
            Integrity["IntegrityEvaluator\nDetección local de paste y anomalías IKI"]
        end

        subgraph Layouts["Dominio de Teclados (packages/keyboard-layouts)"]
            PhysMap["PhysicalLayoutRegistry\nGeometrías ANSI | ISO (IntlBackslash) | JIS"]
            LogicMap["LogicalLayoutMapper\nES-LA, ES-ES, EN-US, Colemak + Mapa de dedos"]
        end

        subgraph OutPorts["Puertos de Salida (Outbound Ports)"]
            ClockPort["ClockPort\nnowMs(): number"]
            ContentPort["ContentRepositoryPort\ngetCapsule(id): ContentCapsule"]
            TelemetryPort["TelemetrySinkPort\nemitKeystroke(evt) | flushSession(summary)"]
            RenderPort["BoardPresenterPort\napplyDiff(CaretDiffDTO)"]
        end

        SessionPort --> FSM
        FSM --> Validator
        FSM --> Metrics
        FSM --> Integrity
        Validator --> Layouts
        FSM --> ClockPort
        FSM --> ContentPort
        FSM --> TelemetryPort
        FSM --> RenderPort
    end

    %% =========================================================
    %% ADAPTADORES DE SALIDA (DRIVEN ADAPTERS)
    %% =========================================================
    subgraph Driven["Adaptadores de Salida (Driven Adapters — apps/web)"]
        BrowserClock["BrowserClockAdapter\nperformance.now()"]
        SolidPresenter["SolidBoardPresenter\nMutación granular DOM + translate3d(caret)"]
        IDBAdapter["IndexedDbStorageAdapter\nCache cápsulas + Guest + Cola offline"]
        HttpAdapter["HttpSyncAdapter\nPOST /v1/sessions -> api-go (Cloud Run)\nIdempotente + Exponential Backoff & Jitter"]
    end

    DOMInput --> SessionPort
    UIController --> SessionPort
    TestHarness --> SessionPort

    ClockPort -. "implementado por" .- BrowserClock
    RenderPort -. "implementado por" .- SolidPresenter
    ContentPort -. "implementado por" .- IDBAdapter
    TelemetryPort -. "implementado por" .- IDBAdapter
    TelemetryPort -. "sync asíncrono" .- HttpAdapter
```

---

## 2. Diagrama de Contratos de Interfaces (`classDiagram` — Contract-First)

```mermaid
classDiagram
    class SessionControllerPort {
        <<interface>>
        +loadSession(capsule: ContentCapsule, profile: KeyboardProfile, policy: ErrorPolicy) TypingSessionState
        +processKeyInput(input: KeyInputDTO) InputResultDTO
        +handleBackspace(deleteWord: boolean) InputResultDTO
        +pause() void
        +resume() void
        +finalizeSession() SessionSummaryDTO
    }

    class KeyInputDTO {
        +string physicalCode
        +string key
        +boolean isComposing
        +boolean isDeadKey
        +boolean isPaste
        +number timestampMs
    }

    class InputResultDTO {
        +number prevCaretIndex
        +number nextCaretIndex
        +number mutatedIndex
        +uint8 newCharState
        +boolean triggerShake
        +SessionMetricsDTO liveMetrics
        +KeystrokeEvent event
    }

    class KeyboardLayoutPort {
        <<interface>>
        +getPhysicalGeometry(standard: PhysicalStandard) KeyGeometry[]
        +resolveFingerForCode(code: string, standard: PhysicalStandard) FingerId
        +getLayoutLabels(layoutId: string) Map~string, KeyLabel~
    }

    class TelemetrySinkPort {
        <<interface>>
        +recordKeystroke(event: KeystrokeEvent) void
        +enqueueSessionSync(summary: SessionSummaryDTO, batch: KeystrokeEvent[]) Promise~void~
    }

    SessionControllerPort ..> KeyInputDTO : recibe
    SessionControllerPort ..> InputResultDTO : retorna
    SessionControllerPort --> KeyboardLayoutPort : consulta
    SessionControllerPort --> TelemetrySinkPort : emite
```

---

## 3. Garantías de Escalabilidad y Migración a Rust/WASM

1. **Portabilidad inmediata:** Al pasar únicamente DTOs planos (`KeyInputDTO` → `InputResultDTO`) por `SessionControllerPort`, en Fase 3 podemos reemplazar la implementación TypeScript interna por un módulo **Rust compilado a WebAssembly (`wasm-bindgen`)** sin cambiar una sola línea de `apps/web` ni de los tests de contrato.
2. **TDD al 100% en milisegundos:** `ClockPort` permite inyectar un reloj determinista (`FakeClock`) en pruebas unitarias para verificar cálculos exactos de WPM, IKI y detección antifraude sin `setTimeout` ni flakiness.

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Baseline | Arquitectura Hexagonal (C4 Nivel 3) y contratos de puertos/DTOs del núcleo `typing-engine` + `keyboard-layouts`. |
| `v1.0.1` | 2026-12-30 | Baseline | Especificación de idempotencia y *exponential backoff + jitter* en `HttpSyncAdapter` (cierre hallazgo ATAM). |
