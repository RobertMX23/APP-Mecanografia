# Entregable Técnico — Flujo Extendido: Input → Board → Validación, Caret y Telemetría

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.0.0`  
**Estado:** `Baseline`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-30`  
**Fase:** Diseño y Planeación de Arquitectura (SWEBOK — Software Design)  
**Presupuesto de latencia del ciclo crítico:** `< 16 ms` P99 (60–120 FPS, *local-first*, cero llamadas de red en el loop de tecla)  
**Alcance:** Captura de teclado (**ANSI / ISO / JIS**), normalización (**ASCII / Unicode NFC**), carga de *tracks* de contenido (Progresivo, Noticias, Poesía/Correos, Código C/C++/Lisp, AI-Era JSON/Prompts), máquina de estados del `typing-engine`, renderizado del Board/Caret y telemetría antifraude (IKI) hacia GCP.

---

## 1. Diagrama de Flujo Técnico Extendido (End-to-End)

```mermaid
%%{init: {'layout': 'elk', 'flowchart': {'curve': 'linear', 'nodeSpacing': 40, 'rankSpacing': 55}}}%%
flowchart TD
    %% =========================================================
    %% FASE 0: INICIALIZACION Y CARGA DE CONTENIDO
    %% =========================================================
    subgraph F0["Fase 0: Inicialización de Sesión y Perfil"]
        P1["Perfil de Teclado\nEstándar físico: ANSI / ISO / JIS\nLayout lógico: ES-LA, ES-ES, EN-US, Colemak"]
        P2["Selección de Track y Modo\nfundamentos | positivo | poesia | correo\nnoticias | codigo (C/C++/Lisp) | ai_agents (JSON/CLI)"]
        P3["Content Loader\nIndexedDB (cache local) / Cloud CDN"]
        P4["Preprocesador de Cápsula\n1. Normalización Unicode NFC o filtro ASCII 32-126\n2. Segmentación en Grapheme Clusters\n3. Tokenizador de sintaxis y delimitadores\n4. Reglas del track: validar Enter / Tab / Strict"]
        P5["Carga opcional de GhostTrack\n(Timeline IKI de mejor intento previo)"]
        P1 --> P4
        P2 --> P3 --> P4
        P4 --> P5
    end

    %% =========================================================
    %% FASE 1: CAPTURA DE ENTRADA (INPUT ADAPTER - DOM)
    %% =========================================================
    subgraph F1["Fase 1: Captura de Input (InputAdapter - DOM)"]
        I1["Evento de Entrada\nkeydown / compositionstart / compositionupdate / compositionend / paste"]
        I2{"¿Evento paste en modo Certificación?"}
        I3["Bloquear paste + Registrar flag antifraude"]
        I4{"¿Tecla modificadora pura o atajo del SO?"}
        I5["Ignorar sin afectar estado ni IKI"]
        I6{"¿Dead Key o IME activo?\nevent.key == Dead o isComposing == true"}
        I7["Estado: COMPOSING\nMuestra preview temporal de diacrítico\nNo mueve caret ni marca error"]
        I8{"¿Es Backspace?"}
        I9["Detectar deleteWord\n(Ctrl+Backspace / Alt+Backspace)"]
        I10{"¿Es Enter o Tab?"}
        I11["Mapear a salto de línea o indentación\nsegún reglas del track activo"]
        I12["Extraer tupla normalizada\ncode físico + key NFC + performance.now()"]

        I1 --> I2
        I2 -- "Sí" --> I3
        I2 -- "No" --> I4
        I4 -- "Sí" --> I5
        I4 -- "No" --> I6
        I6 -- "Sí" --> I7
        I7 -- "compositionend" --> I12
        I6 -- "No" --> I8
        I8 -- "Sí" --> I9
        I8 -- "No" --> I10
        I10 -- "Sí" --> I11 --> I12
        I10 -- "No" --> I12
    end

    P5 --> I1

    %% =========================================================
    %% FASE 2: TYPING ENGINE CORE (0 DOM - TS FSM -> RUST/WASM)
    %% =========================================================
    subgraph F2["Fase 2: Typing Engine Core (Puro, 0 DOM — TS FSM / Rust WASM)"]
        E1["Calcular IKI = t_now - t_prev\nIniciar cronómetro en primera tecla válida"]
        E2["handleBackspace(state, deleteWord)\nRetrocede caretIndex y revierte charStates\nMantiene trazabilidad de error corregido"]
        E3{"Comparar keyNFC vs targetGraphemes[caretIndex]"}
        E4["charStates[i] = CORRECTO (1)\ncaretIndex++\nIncrementa racha y actualiza delimitadores"]
        E5{"Política de error activa"}
        E6["Modo FLOW\ncharStates[i] = ERROR (2)\ncaretIndex++"]
        E7["Modo STRICT\ncharStates[i] = ERROR (2)\nMantiene caretIndex + emite señal shake"]
        E8["Modo DIACRITIC-TOLERANT (opcional)\nValida letra base y marca advertencia de tilde"]
        E9["Actualizar Métricas en Vivo\nWPM Bruto / WPM Neto / Precisión / Mapa IKI por tecla y bigrama"]

        I9 --> E2 --> E9
        I12 --> E1 --> E3
        E3 -- "Coincide" --> E4 --> E9
        E3 -- "No coincide" --> E5
        E5 -- "Flow" --> E6 --> E9
        E5 -- "Strict" --> E7 --> E9
        E5 -- "Diacritic-Tolerant" --> E8 --> E9
    end

    %% =========================================================
    %% FASE 3: RENDERIZADO ULTRA-BAJA LATENCIA (< 16 ms)
    %% =========================================================
    subgraph F3["Fase 3: Board UI & Renderizado (< 16 ms / 60-120 FPS)"]
        R1["Actualización Granular del Carácter\nSolo muta el nodo afectado (sin re-render global)"]
        R2["Movimiento Fluido del Caret\nCSS transform: translate3d(x, y, 0)"]
        R3["Actualización de Ghost Caret\n(Sincronizado por requestAnimationFrame)"]
        R4["Teclado Visual ANSI/ISO/JIS\nIlumina tecla física vía KeyboardEvent.code\ny dedo ergonómico correspondiente"]
        R5["HUD de Métricas y Sintaxis\nWPM, Precisión, racha y balance de delimitadores"]
        E9 --> R1
        E9 --> R2
        E9 --> R3
        E9 --> R4
        E9 --> R5
    end

    %% =========================================================
    %% FASE 4: TELEMETRIA, ANTIFRAUDE Y SINCRONIZACION GCP
    %% =========================================================
    subgraph F4["Fase 4: Telemetría, Antifraude y Sync Asíncrono (GCP)"]
        T1["Buffer Local en Memoria\n(KeystrokeEvent: t, code, expected, actual, IKI)"]
        T2{"¿caretIndex == targetGraphemes.length?"}
        T3["Estado: COMPLETED\nCalcula resumen local inmediato + Firma de cadencia IKI"]
        T4["Persistencia Offline-First\nGuardar sesión y cola de sync en IndexedDB"]
        T5["Sync Worker Asíncrono\nPOST /v1/sessions -> API Go (Cloud Run)"]
        T6["Pipeline GCP\nCloud SQL (progreso) + Pub/Sub -> BigQuery (bigramas)\n+ Validación antifraude para Open Badges 3.0 (LinkedIn)"]

        E9 --> T1 --> T2
        T2 -- "No" --> I1
        T2 -- "Sí" --> T3 --> T4 --> T5 --> T6
    end
```

---

## 2. Diagrama de Secuencia del Ciclo Crítico (`< 16 ms`)

Muestra la frontera estricta entre el **loop síncrono en cliente** (que nunca toca red) y el **procesamiento asíncrono en GCP**.

```mermaid
sequenceDiagram
    autonumber
    participant User as Teclado / SO
    participant Input as InputAdapter (DOM)
    participant Engine as TypingEngine (TS/WASM)
    participant Board as BoardRenderer (SolidJS)
    participant Buffer as TelemetryBuffer / IDB
    participant GCP as API Go (Cloud Run)

    Note over User,Board: Presupuesto total del frame: < 16 ms (60-120 FPS)
    User->>Input: keydown (code="KeyE", key="é", t=1204.2ms)
    Input->>Input: Verifica !isComposing, !paste, normaliza NFC
    Input->>Engine: processKeyInput(code, keyNFC, t)
    Engine->>Engine: Valida target[caretIndex], calcula IKI, actualiza Uint8Array
    Engine-->>Board: Diff mínimo (index, newState, nextCaretPos, code)
    Engine-->>Buffer: push(KeystrokeEvent) [O(1) en memoria]
    Board->>Board: Muta carácter + translate3d(caret) + resalta tecla física
    Note over Board: Frame pintado en ~2-6 ms

    opt Solo al finalizar la sesión (fuera del loop crítico)
        Engine->>Buffer: finalizeSession() + resumen IKI antifraude
        Buffer->>Buffer: Guarda en IndexedDB (offline-first)
        Buffer->>GCP: POST /v1/sessions (asíncrono con retry)
        GCP-->>Buffer: 202 Accepted (progreso guardado + estado de badge)
    end
```

---

## 3. Máquina de Estados del `TypingEngine`

```mermaid
stateDiagram-v2
    [*] --> IDLE
    IDLE --> LOADING: selectTrack(trackId, keyboardProfile)
    LOADING --> READY: capsuleNormalized & segmented
    READY --> TYPING: firstValidKeystroke (t0)

    TYPING --> COMPOSING: Dead key / compositionstart
    COMPOSING --> TYPING: compositionend (carácter NFC consolidado)

    TYPING --> PAUSED: window blur / pause()
    PAUSED --> TYPING: resume() / keydown

    TYPING --> INVALIDATED: paste / anomalía crítica en modo Certificación
    INVALIDATED --> READY: restartSession()

    TYPING --> COMPLETED: caretIndex == length
    COMPLETED --> SYNCING: enqueueSync(IndexedDB -> GCP)
    SYNCING --> IDLE: reset / nextCapsule
    COMPLETED --> READY: retrySameCapsule()
```

---

## 4. Matriz de Casos Borde (Checklist para TDD en Sprint 1)

| Caso / Evento | Entrada cruda | Comportamiento esperado del `TypingEngine` | Efecto en `caretIndex` | Telemetría / Antifraude |
| :--- | :--- | :--- | :--- | :--- |
| **Tecla muerta (acento en español)** | 1) `key: "Dead"`, `code: "BracketLeft"`<br>2) `key: "a"`, `code: "KeyA"` → `"á"` | En (1) pasa a `COMPOSING`, sin error. En (2) normaliza `"á"` a **NFC** y compara contra `target[caretIndex]`. | No se mueve en (1); avanza `+1` en (2). | Registra `isDeadKeyComposed: true` e IKI consolidado. |
| **Tecla extra ISO (`< >`)** | `code: "IntlBackslash"`, `key: "<"` | Valida carácter `"<"` y mapea el resaltado visual a la tecla física entre `ShiftLeft` y `KeyZ` en perfil **ISO**. | Avanza `+1` si coincide. | Registra `physicalCode: "IntlBackslash"` para mapa de calor ISO. |
| **Modificadores puros** | `Shift`, `AltGraph`, `Control`, `CapsLock` | Ignorados por el validador de texto; solo actualizan estado visual de modificadores en el teclado virtual. | Sin cambios. | No altera IKI ni conteo de errores. |
| **`Backspace` simple** | `key: "Backspace"` | Si `caretIndex > 0`, revierte `charStates[caretIndex - 1]` a `PENDIENTE (0)`. | Retrocede `-1`. | Registra evento de corrección (mantiene precisión bruta vs. neta). |
| **`Ctrl+Backspace` / `Alt+Backspace`** | `key: "Backspace"` + `ctrlKey` | Retrocede hasta el inicio de la palabra/token actual (sin cruzar a palabras previas ya confirmadas si se configura así). | Retrocede hasta límite de palabra. | Registra corrección en bloque. |
| **`Enter` en Poesía / Correo / Código** | `key: "Enter"` | Si el track activa `validateNewlines: true`, exige `\n`; en modo código puede auto-consumir indentación o exigir `Tab`/espacios según configuración. | Avanza al inicio de la siguiente línea. | Registra latencia de retorno de carro (`Enter`). |
| **Delimitadores en Código / JSON / AI Agents** | `{ } [ ] ( ) < > " '` | Valida ASCII exacto (32–126) y actualiza estado de emparejamiento visual en el Board. | Avanza `+1` si coincide. | Agrupa errores/IKI bajo categoría `delimiters` para analítica. |
| **Intento de *Copy-Paste* o bot** | Evento `paste` o IKI < 5 ms sostenido | Bloquea `paste`; en modo **Certificación LinkedIn** invalida el intento y marca sesión como no certificable. | Detiene / invalida certificación. | Emite flag `integrityViolation` para auditoría en GCP. |
| **Desconexión a internet en medio de sesión** | Sin red (`navigator.onLine === false`) | La sesión termina normalmente sin interrupciones; el resultado queda en cola en **IndexedDB**. | Sin impacto. | `SyncWorker` reintenta automáticamente al recuperar conexión. |

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Baseline | Versión inicial del flujo extendido en 5 fases, secuencia `< 16 ms`, máquina de estados y matriz TDD. |
