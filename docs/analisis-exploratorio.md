# Análisis Exploratorio — APP-Mecanografia (Arquitectura Moderna Polistack en GCP)

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.4.1`  
**Estado:** `Baseline`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-30`

## 1. Resumen Ejecutivo

El mercado actual de mecanografía está fragmentado en dos extremos que rara vez se unen bien:
1. **Herramientas minimalistas o educativas** (Monkeytype, Keybr, TypingClub, TypingMaster), muy buenas en métricas o currículo, pero con carencias en localización física/lógica de teclados (ANSI vs. ISO, acentos/teclas muertas) o baja retención lúdica.
2. **Videojuegos de mecanografía** (Steam e Indie como *Glyphica*, *Epistory*, *The Textorcist*, *ZType*), excelentes en adrenalina y retención, pero diseñados casi exclusivamente para inglés ASCII (US-ANSI) y sin analítica fina ni entrenamiento adaptativo real.

### Decisiones Arquitectónicas Clave
* **Local-First & Zero-Latency Typing Engine (< 16 ms):** Toda la captura de teclas, normalización Unicode/ASCII, validación en tiempo real y movimiento del *caret* viven 100% en el cliente. Ninguna pulsación depende de la red.
* **Núcleo portable Hexagonal (TypeScript FSM en Fase 1 → Rust/WASM en Fase 3, `ADR-0001`):** El motor de validación, métricas (WPM neto/bruto, precisión, `avancePct`, cadencia IKI) y máquina de estados nace en **TypeScript puro sin DOM** detrás de `SessionControllerPort` (migrable a **Rust/WASM** en Fase 3 para Web y Desktop Tauri), mientras la capa visual corre en **TypeScript + SolidJS** (`ADR-0002`) por su reactividad granular sin Virtual DOM.
* **Separación estricta Scancode vs. Carácter:** El motor procesa en paralelo el código físico (`KeyboardEvent.code`) para el teclado visual/mapa de dedos (**ANSI / ISO / JIS**) y el carácter normalizado (`KeyboardEvent.key` + eventos de composición IME/teclas muertas en **Unicode NFC / ASCII**).
* **Arquitectura Polistack Cloud-Native en GCP:**
  * **Go (Cloud Run):** API principal de baja latencia (sesiones, textos, autenticación, rankings y WebSockets para carreras/*ghosts*).
  * **Python (Cloud Run Jobs / Worker):** Pipeline adaptativo y analítica de n-gramas / teclas débiles sobre **BigQuery**.
  * **Datos e Infraestructura:** **Cloud CDN** para contenido estático y corpus de textos, **Cloud SQL (PostgreSQL)** para datos relacionales, **Memorystore (Redis)** para rankings/salas en vivo y **Pub/Sub → BigQuery** para telemetría asíncrona de pulsaciones.

---

## 2. Benchmark del Ecosistema (Steam, Microsoft, Google e Indie/Web)

| Plataforma | Título / App | Enfoque | Fortalezas clave | Limitaciones / Brechas |
| :--- | :--- | :--- | :--- | :--- |
| **Steam** | **Glyphica: Typing Survival** | Roguelike survival (*Vampire Survivors* + typing) | Altísima retención (+90% reseñas positivas), progresión con mejoras, modo relajado. | Enfocado en inglés; sin entrenamiento de postura/dedos ni código. |
| **Steam** | **Epistory - Typing Chronicles** | Aventura narrativa en mundo origami | Inmersión artística, combate y exploración 100% por teclado, dificultad adaptativa. | Orientado a juego cerrado; no funciona como tutor diario ni soporta programación. |
| **Steam** | **The Textorcist** | Bullet-hell + escritura de exorcismos | Multitarea intensa (esquivar + escribir), excelente *game feel* y ritmo. | Curva de dificultad extrema; poca utilidad para mecanografía profesional. |
| **Steam** | **The Typing of The Dead: Overkill** | Arcade shooter de zombis | Velocidad bajo presión, humor, ritmo arcade inmediato. | Motor antiguo, sin soporte moderno multi-layout/diacríticos. |
| **Steam** | **Bongo Cat** | Compañero de escritorio / gamificación pasiva | Recompensa cualquier pulsación diaria en segundo plano; gran viralidad. | No enseña ni valida precisión. |
| **Microsoft Store** | **TypingMaster 12 / TypingMagic** | Tutor profesional + minijuegos (*WordTris*, *Bubbles*) | Diagnóstico de teclas débiles (*TypingMeter*), cursos estructurados, soporte offline. | Interfaz fechada, modelo de escritorio clásico sin ecosistema cloud moderno. |
| **Microsoft Store** | **TypeMaster / Typing Test** | Práctica offline con literatura y *Word Rain* | Distraction-free, práctica offline, *ghost race* básico. | Poca profundidad técnica y personalización limitada. |
| **Google Play / Chrome** | **Typing Master (Android) / Apps Chrome** | Práctica móvil con teclado Bluetooth/USB | Portabilidad con tablets + leaderboards de Google Play Games. | Latencia Bluetooth y soporte deficiente de layouts internacionales. |
| **Indie / Web** | **Monkeytype** | Test minimalista open-source | Estándar de oro en UX minimalista, métricas detalladas, temas, modos de código. | No enseña desde cero; poca gamificación; validación en JS sujeta a carga del navegador. |
| **Indie / Web** | **Keybr** | Tutor algorítmico por n-gramas | Genera palabras fonéticas según tus teclas más lentas; excelente ciencia de aprendizaje. | Estética seca/repetitiva; poca variedad de modos reales (código, narrativa, arcade). |
| **Indie / Web** | **ZType** | Arcade shoot-'em-up espacial en navegador | Excelente sensación arcade y simplicidad inmediata. | Solo inglés/ASCII; sin métricas profundas ni personalización de layout. |
| **Indie / Web** | **TypeRacer / Nitro Type** | Carreras multijugador en tiempo real | Fuerte componente social/competitivo y citas reales. | Frecuentemente limitado a ASCII; penalizaciones rígidas en errores; interfaz recargada. |
| **Indie / Web** | **TypingClub** | Curso escolar gamificado | Cientos de lecciones paso a paso, videos de ergonomía, insignias. | Orientado a principiantes/escuelas; frustrante para usuarios intermedios o programadores. |

---

## 3. Diagnóstico: Errores Históricos y Quejas de Usuarios vs. Solución Propuesta

| Dolor / Error Histórico | Causa Raíz Técnica | Solución Arquitectónica en `APP-Mecanografia` |
| :--- | :--- | :--- |
| **Input lag y efecto "ráfaga" (*burst*)** | Frameworks pesados re-renderizan todo el párrafo en cada `keydown`; extensiones o GC del navegador bloquean el hilo principal. | Motor core en **Rust/WASM** + UI con reactividad granular (**SolidJS/Svelte**) o capa Canvas/DOM optimizado por carácter (`transform: translate3d` para el caret), presupuesto estricto **< 16 ms** por frame. |
| **Ruptura con teclados ISO, Dvorak o Colemak** | Asumir **US-ANSI QWERTY** fijo y mezclar `event.code` con `event.key`. | Separar capa física (**ANSI / ISO / JIS** vía `KeyboardEvent.code`) de capa lógica (layout activo + detección con Keyboard Map API y selector manual persistente). |
| **Fallo con acentos (`á, é, ñ, ü`) y *dead keys*** | Tratar la tecla muerta como un carácter fallido inmediato antes de completar la composición. | Máquina de estados de entrada que escucha `compositionstart` / `compositionupdate` / `compositionend` y detecta `event.key === "Dead"`, normalizando texto objetivo y entrada a **Unicode NFC**. |
| **Limitación exclusiva a ASCII** | Motores construidos sobre tablas ASCII de 128 bytes sin soporte de grafemas. | Soporte dual explícito: **modo ASCII estricto** (imprimibles 32–126 para programación en C/C++/Lisp) y **modo Unicode UTF-8 completo** segmentado por *grapheme clusters* (`Intl.Segmenter` / `unicode-segmentation` en Rust). |
| **Bloqueo frustrante ante un error** | Políticas rígidas que impiden avanzar o destruyen el ritmo al equivocarse en una tilde. | Modos configurables: *Strict* (bloqueo), *Flow* (marca error en rojo y permite seguir o corregir con `Backspace`/`Ctrl+Backspace`) y *Diacritic-Tolerant* opcional. |
| **WPM inconsistente y métricas opacas** | Mezclar WPM bruto vs. neto sin descontar errores no corregidos ni medir pausas. | Fórmula estándar transparente: $WPM_{\text{bruto}} = \frac{\text{caracteres} / 5}{\text{minutos}}$, $WPM_{\text{neto}} = WPM_{\text{bruto}} - \frac{\text{errores no corregidos}}{\text{minutos}}$, más latencia por tecla (IKI: *Inter-Key Interval*). |
| **Aburrimiento y abandono** | Ejercicios estáticos (`asdf jklñ`) desconectados de textos reales. | Motor híbrido: lecciones adaptativas por n-gramas + textos reales + modo código + modos arcade gamificados (ej. tipo Tetris/WordTris). |
| **Sin soporte offline** | Dependencia de APIs síncronas para cargar cada lección o guardar progreso. | PWA / Local-First con **IndexedDB** y sincronización en segundo plano hacia GCP cuando vuelve la conexión. |

---

## 4. Arquitectura del Flujo Inicial (Input → Board → Validación y Caret)

### 4.1 Diagrama de Flujo en Tiempo Real

> **Entregable técnico extendido:** Ver la especificación completa (flujo end-to-end por fases, diagrama de secuencia `< 16 ms`, máquina de estados `stateDiagram-v2` y matriz de casos borde para TDD) en [flujo-input-board-caret.md](./arquitectura/diagramas/flujo-input-board-caret.md).

```mermaid
%%{init: {'layout': 'elk', 'flowchart': {'curve': 'linear', 'nodeSpacing': 40, 'rankSpacing': 55}}}%%
flowchart TD
    A["Perfil ANSI/ISO/JIS + Track (Progresivo / Código / AI-Agents)"] --> B["Content Loader (IndexedDB / Cloud CDN) → Normalización NFC/ASCII + Sintaxis"]
    C["Usuario pulsa tecla (keydown / composition / paste)"] --> D{"¿Paste, Dead Key o Backspace?"}
    D -- "Paste (Certificación)" --> E["Bloqueo + Flag antifraude"]
    D -- "Dead Key / IME" --> F["Estado: COMPOSING (sin marcar error)"]
    F -- "compositionend" --> G["Captura dual: code físico + key NFC + timestamp"]
    D -- "Backspace" --> H["handleBackspace (retrocede caretIndex y conserva traza)"]
    D -- "Tecla normal / Enter" --> G
    B --> I["Typing Engine Core (0 DOM — TS FSM / Rust WASM)"]
    G --> I
    H --> I
    I --> J{"¿Coincide con target[caretIndex]?"}
    J -- "Sí" --> K["CORRECTO + caretIndex++ + delimitadores"]
    J -- "No" --> L["Política Flow / Strict / Diacritic-Tolerant"]
    K --> M["Board UI (< 16 ms): mutación granular + translate3d(caret) + Ghost + Teclado físico"]
    L --> M
    M --> N["Buffer IKI antifraude (memoria → IndexedDB)"]
    N --> O{"¿Fin de sesión?"}
    O -- "No" --> C
    O -- "Sí" --> P["Resumen local inmediato + Sync asíncrono a GCP (Cloud Run → Pub/Sub → BigQuery / Badges)"]
```

### 4.2 Modelo de Datos Mínimo de Sesión

```ts
type PhysicalStandard = "ANSI" | "ISO" | "JIS";
type ErrorPolicy = "flow" | "strict";
type CharsetMode = "ascii" | "unicode";

interface KeyboardProfile {
  physical: PhysicalStandard;     // ANSI | ISO | JIS
  layoutId: string;               // ej. "es-LA-qwerty", "es-ES-qwerty", "en-US-qwerty", "en-US-colemak"
  charsetMode: CharsetMode;       // "ascii" (código) o "unicode" (idiomas)
}

interface KeystrokeEvent {
  timestampMs: number;            // performance.now() de alta precisión
  physicalCode: string;           // ej. "KeyA", "BracketLeft", "IntlBackslash" (clave en ISO)
  expectedChar: string;           // grafema normalizado NFC
  actualChar: string;             // grafema ingresado normalizado NFC
  isCorrect: boolean;
  isDeadKeyComposed: boolean;
  caretIndex: number;
  ikiMs: number;                  // tiempo desde la pulsación anterior
}

interface TypingSessionState {
  sessionId: string;
  targetGraphemes: string[];      // texto objetivo dividido por grafemas Unicode
  charStates: Uint8Array;         // 0=pendiente, 1=correcto, 2=error, 3=corregido
  caretIndex: number;
  isComposing: boolean;
  errorPolicy: ErrorPolicy;
  keyboard: KeyboardProfile;
  startedAtMs: number | null;
  keystrokes: KeystrokeEvent[];
}
```

### 4.3 Reglas para Casos Borde Críticos
1. **`KeyboardEvent.code` vs. `KeyboardEvent.key`:**
   * `code` identifica la **posición física** (ej. `IntlBackslash` solo existe en teclados **ISO** junto al Shift izquierdo) y sirve para iluminar la tecla correcta y asignar el dedo correspondiente en el mapa ergonómico.
   * `key` identifica el **carácter lógico** producido por el sistema operativo y se usa para validar contra `targetGraphemes[caretIndex]`.
2. **Normalización ASCII / Unicode (NFC):**
   * Antes de iniciar la sesión, el texto objetivo se normaliza a `NFC` (`str.normalize("NFC")`) y se segmenta en grafemas. Así se evita que una `á` compuesta (`a` + `\u0301`) en macOS falle contra una `á` precompuesta (`\u00E1`) en Windows/Linux.
3. **Teclas muertas e IME:**
   * Si `event.key === "Dead"` o `event.isComposing === true`, el motor **no penaliza ni mueve el caret**; espera al carácter final consolidado.
4. **Política de `Backspace` y `Ctrl+Backspace`:**
   * `Backspace` retrocede `caretIndex` en 1 (si > 0) y marca el carácter previo como `pendiente` (conservando en telemetría que hubo corrección para distinguir precisión bruta vs. neta).
   * `Ctrl+Backspace` / `Alt+Backspace` retrocede hasta el inicio de la palabra actual si el usuario cometió un error dentro de ella.

---

## 5. Matriz Comparativa de Tecnologías (Enfoque Polistack)

| Capa | Opción A (Recomendada) | Opción B (Alternativa) | Latencia Input | Complejidad | Portabilidad | Encaje en GCP |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Typing Engine (Core)** | **Rust → WebAssembly (WASM)** | TypeScript puro (FSM) | Excelente (< 1 ms en lógica) | Media | Altísima (Web, Tauri Desktop, CLI, Mobile) | Neutral (corre en cliente; compilable en Cloud Build) |
| **Frontend / Board UI** | **TypeScript + SolidJS** (o Svelte 5) | React 19 + optimización manual / Canvas | Excelente (< 8–16 ms, sin Virtual DOM diffing) | Baja-Media | Alta (Web + PWA + Tauri) | Excelente (Cloud Storage + Cloud CDN) |
| **Modo Juego / Arcade** | **Canvas 2D / PixiJS (WebGL)** integrado al mismo Engine WASM | Motor externo (Godot/Unity WebGL) | Excelente (60–120 FPS constantes) | Media | Alta (mismo paquete web ligero) | Excelente (bundles pequeños en CDN) |
| **Backend API & Tiempo Real** | **Go (Fiber / Chi + WebSockets)** | Node.js (Fastify) / Rust (Axum) | N/A (fuera del loop de tecla; API < 30 ms) | Baja-Media | Alta (binario estático pequeño) | Sobresaliente en **Cloud Run** (arranque en frío ultrarrápido y bajo consumo RAM) |
| **Analítica & Motor Adaptativo** | **Python (FastAPI / Cloud Run Jobs)** | Go + SQL directo | Asíncrono (batch/streaming) | Baja | Alta | Sobresaliente con **BigQuery, Pub/Sub y Vertex AI** |
| **Base de Datos** | **Cloud SQL (PostgreSQL) + Memorystore (Redis)** | Firestore puro | Baja (lectura cacheada) | Media | Alta (estándar SQL) | Nativo en GCP; escala limpio de MVP a producción |

> **Nota práctica para MVP:** Puedes arrancar el Typing Engine en **TypeScript puro con arquitectura de máquina de estados desacoplada** (mismo contrato de interfaz) para iterar en días, y migrar el módulo core a **Rust/WASM** en cuanto incorpores modos pesados (Tetris/Arcade o app de escritorio Tauri) sin tocar la UI.

---

## 6. Arquitectura Polistack Escalable en GCP

```mermaid
%%{init: {'layout': 'elk', 'flowchart': {'curve': 'linear', 'nodeSpacing': 40, 'rankSpacing': 55}}}%%
flowchart LR
    subgraph Client["Plano Cliente (Local-First | Latencia < 16 ms)"]
        UI["Board UI + Teclado Visual ANSI/ISO (TypeScript + SolidJS)"]
        Arcade["Modo Arcade / Tetris (Canvas 2D / WebGL)"]
        Engine["Typing Engine (Rust/WASM o TS FSM)\nValidación, Caret, NFC/ASCII, WPM"]
        IDB[("IndexedDB\nCache textos + Cola offline")]
        UI <--> Engine
        Arcade <--> Engine
        Engine <--> IDB
    end

    subgraph Edge["Borde y Seguridad (GCP)"]
        CDN["Cloud CDN + Cloud Storage\n(SPA, WASM, Corpus de textos)"]
        Armor["Cloud Armor + Load Balancer"]
        Auth["Identity Platform\n(Google / GitHub / Email)"]
    end

    subgraph Services["Plano de Servicios Polistack (Cloud Run)"]
        GoAPI["Core API & Realtime Service\n(Go — Sesiones, Rankings, Carreras WS)"]
        PyWorker["Adaptive & Analytics Worker\n(Python — N-gramas, Teclas débiles, IA)"]
    end

    subgraph Data["Plano de Datos y Analítica (GCP)"]
        SQL[("Cloud SQL PostgreSQL\nUsuarios, Progreso, Lecciones")]
        Redis[("Memorystore Redis\nLeaderboards & Salas en vivo")]
        PubSub[["Cloud Pub/Sub\nIngesta asíncrona de keystrokes"]]
        BQ[("BigQuery\nAnalítica masiva de pulsaciones y mapas de calor")]
    end

    Client -- "Assets y textos estáticos" --> CDN
    Client -- "Auth JWT" --> Auth
    Client -- "HTTPS / WebSocket" --> Armor --> GoAPI
    GoAPI --> SQL
    GoAPI --> Redis
    GoAPI -- "Publica telemetría" --> PubSub
    PubSub --> BQ
    PubSub --> PyWorker
    PyWorker --> BQ
    PyWorker -- "Actualiza perfil adaptativo" --> SQL
```

### Estrategia de Costos y Escalabilidad en GCP
* **Etapa MVP (costo cercano a \$0):** Frontend en Cloud Storage + CDN, API en **Cloud Run** con `min-instances=0` (escala a cero sin tráfico), base de datos pequeña o Firestore en capa gratuita, y telemetría agregada antes de enviar.
* **Etapa Escala:** Activar `min-instances` en Go Cloud Run para evitar cold starts en carreras multijugador, Memorystore Redis para rankings globales en tiempo real y streaming vía Pub/Sub hacia BigQuery para recalcular ejercicios adaptativos sin impactar la base transaccional.

---

## 7. Análisis Estratégico: Patrones, Océanos Azules, Semáforo y Progresión de Contenidos

### 7.1 Patrones Identificados en el Mercado

| # | Patrón detectado | Evidencia en el ecosistema | Oportunidad para `APP-Mecanografia` |
| :-: | :--- | :--- | :--- |
| **1** | **Fractura Juego vs. Aprendizaje** | Steam (*Glyphica*, *Epistory*) retiene pero no enseña; Web (*Keybr*, *Monkeytype*) mide bien pero aburre a mediano plazo. | Unir entrenamiento adaptativo real con *game feel* arcade. |
| **2** | **Sesgo US-ANSI e inglés ASCII** | La mayoría rompe acentos, `ñ`, *dead keys* o mapas físicos **ISO** (ES-LA, ES-ES, Europa). | Soporte nativo **ANSI / ISO / JIS** + normalización **ASCII / Unicode NFC**. |
| **3** | **Desconexión con escritura moderna** | Entrenan prosa clásica en lugar de código (`{} [] () -> ::`), CLI, JSON o prompts para AI Agents. | Tracks especializados en código (**C, C++, Lisp**), JSON, scripts CLI e instrucciones para agentes de IA. |
| **4** | **Latencia y deuda arquitectónica** | Re-renderizados pesados en web (*burst/lag*); apps de escritorio viejas (*TypingMaster*) sin nube moderna. | Motor *local-first* (< 16 ms, TS → Rust/WASM) + backend polistack en **GCP**. |
| **5** | **Gamificación superficial vs. *Flow*** | Medallas escolares (*TypingClub*) pierden atractivo en adultos; lo que retiene es ritmo, contenido vivo y superar marcas. | Feedback instantáneo, contenido progresivo real, *ghost* propio y badges verificables. |

### 7.2 Tabla Final de Océanos Azules y Rojo con Semáforo y Tiempos de Desarrollo

**Leyenda del Semáforo:**
* 🟢 **Verde — Fase 1 (MVP):** Cimiento del núcleo, scaffold polistack y diferenciación inmediata.
* 🟡 **Amarillo — Fase 2 (V1.1):** Retención diaria, crecimiento orgánico (LinkedIn) y pipelines en GCP.
* 🟠 **Naranja — Fase 3 (V2):** Diferenciación profunda (Canvas/WebGL y Desktop Tauri/WASM).
* 🔵 **Azul — Fase 4 (Escala):** Expansión comercial/B2B y nuevos mercados.
* 🔴 **Rojo — Evitar:** Mercado saturado sin ventaja competitiva.

*(Tiempos estimados para 1–2 ingenieros aplicando **Scaffold del monorepo, Clean Code, Arquitectura Limpia/Hexagonal, prácticas SWEBOK** —requisitos, diseño, pruebas automatizadas, SCM/CI-CD, calidad— y base escalable **Polistack en GCP**.)*

| Semáforo | # | Tipo de Océano | Propuesta de valor | Competencia | Potencial | Esfuerzo | Rol estratégico | Fase | Tiempo de desarrollo *(Core, Clean Code, SWEBOK, GCP)* |
| :-: | :-: | :--- | :--- | :---: | :---: | :---: | :--- | :---: | :--- |
| 🟢 | **1** | **First-Class ANSI/ISO/JIS & Unicode *(+ Núcleo & Scaffold)*** | Monorepo polistack, `typing-engine` < 16 ms con soporte nativo ANSI/ISO/JIS, `ñ`, tildes, *dead keys*, NFC/ASCII, TDD y CI/CD base en GCP. | Baja | Muy Alto | Medio-Alto | **Cimiento técnico y runtime** | **Fase 1 (MVP)** | **3 – 4 semanas** *(incluye scaffold, Clean Architecture y pipeline base GCP)* |
| 🟢 | **2** | **Progresión Incremental (Base)** | Salto gradual de `jjj/kkk` a **frases positivas, poesía, narrativa y correos reales** en el Board + persistencia local/API Go. | Baja | Muy Alto | Bajo-Medio | **Motor de retención base** | **Fase 1 (MVP)** | **2 – 3 semanas** |
| 🟢 | **3** | **Developer / Code Typing** | Práctica con símbolos ASCII, paréntesis y sintaxis real (**C, C++, Lisp**, CLI) con resaltado y métricas por delimitador. | Baja | Muy Alto | Bajo-Medio | Diferenciador de nicho | **Fase 1 (MVP)** | **1.5 – 2 semanas** |
| 🟢 | **4** | **AI-Era Structured Typing** | Práctica de **JSON/YAML, Scripts CLI e instrucciones para AI Agents** (Markdown/XML/tool-calls) sobre el mismo motor. | Muy Baja | Muy Alto | Bajo | Diferenciador viral hoy | **Fase 1 (MVP)** | **1 – 2 semanas** |
| 🟡 | **5** | **Contenido Vivo (Noticias por tema)** | Worker en Python (GCP) que cura y trocea noticias diarias por tema en cápsulas de 40–70 palabras vía Cloud CDN. | Baja | Muy Alto | Medio | Hábito diario continuo | **Fase 2 (V1.1)** | **2 – 3 semanas** |
| 🟡 | **6** | **Micro-sesiones + *Ghost* Asíncrono** | Retos de 60–90 s compitiendo contra tu propio *ghost* o marcas grabadas (sin problema de salas vacías). | Baja | Alto | Bajo-Medio | Retención desde usuario #1 | **Fase 2 (V1.1)** | **1.5 – 2 semanas** |
| 🟡 | **7** | **Certificación & Badge LinkedIn** | Constancia verificable (**Open Badges 3.0**), URL pública y validación antifraude por telemetría IKI en GCP. | Baja | **Muy Alto** | Medio | **Crecimiento orgánico y monetización** | **Fase 2 (V1.1)** | **2 – 3 semanas** |
| 🟠 | **8** | **Adaptive Arcade (*WordTris / CodeTris*)** | Mecánicas tipo Tetris (SRS) / *survival* en Canvas/WebGL alimentadas por tus bigramas y teclas débiles (BigQuery/Python). | Muy Baja | Muy Alto | Medio-Alto | Diferenciador defendible | **Fase 3 (V2)** | **4 – 6 semanas** |
| 🟠 | **9** | **Desktop Companion Pasivo** | App ligera local-first (estilo *Bongo Cat* + *TypingMeter*) empaquetada con Tauri + núcleo Rust/WASM. | Media-Baja | Medio-Alto | Medio-Alto | Expansión de plataforma | **Fase 3 (V2)** | **3 – 4 semanas** |
| 🔵 | **10** | **B2B / EdTech Técnico** | Multi-tenancy, RBAC y paneles en GCP (BigQuery) para bootcamps, universidades y equipos de ingeniería. | Media | Alto | Alto | **Escala comercial B2B** | **Fase 4 (Escala)** | **5 – 6 semanas** |
| 🔵 | **11** | *(Opcional)* **Idiomas Tecleando** | Practicar inglés/otros idiomas combinando noticias, frases y correos bilingües con seguimiento de vocabulario. | Baja | Alto | Medio | Expansión de mercado | **Fase 4 (Escala)** | **2 – 3 semanas** |
| 🔴 | **—** | **Océano Rojo (Evitar)** | Otro test minimalista genérico (*Monkeytype*) o curso escolar clásico (*TypingClub*). | Muy Alta | Bajo | Alta | Sin diferenciación | **Descartado** | **N/A (No invertir)** |

#### Resumen de Tiempos Acumulados por Fase
* 🟢 **Fase 1 — MVP Funcional (Ítems 1–4):** **7.5 – 11 semanas** (~2 a 2.5 meses).
* 🟡 **Fase 2 — Retención, Noticias y LinkedIn (Ítems 5–7):** **5.5 – 8 semanas** (~1.5 a 2 meses).
* 🟠 **Fase 3 — Arcade & Desktop (Ítems 8–9):** **7 – 10 semanas** (~2 meses).
* 🔵 **Fase 4 — Escala B2B / Idiomas (Ítems 10–11):** **7 – 9 semanas**.

### 7.3 Criterios de Orden de Implementación

| Criterio | Pregunta filtro | Aplicación al roadmap |
| :--- | :--- | :--- |
| **1. Dependencia arquitectónica** | ¿Otros módulos dependen de esto para existir? | El **#1 (ANSI/ISO/JIS + ASCII/Unicode + Scaffold)** es obligatorio al inicio para no reescribir el motor después. |
| **2. Reutilización del mismo motor** | ¿Aporta valor sin crear otro runtime? | **#2, #3 y #4** (Progresión, Código y JSON/AI Agents) corren sobre el mismo `typing-engine`. |
| **3. Retención temprana (Hábito)** | ¿Hace que el usuario vuelva mañana? | **#2 (Progresión real)**, **#5 (Noticias diarias)** y **#6 (*Ghost*)** evitan el abandono tras el mes 1. |
| **4. Adquisición orgánica (*Growth Loop*)** | ¿Trae usuarios nuevos sin pagar anuncios? | **#7 (Badge LinkedIn verificable)** convierte cada constancia en tráfico orgánico gratuito. |
| **5. Integridad y antifraude** | ¿Se puede confiar en la credencial emitida? | La telemetría IKI (tiempo entre pulsaciones) validada en GCP evita *copy-paste* y bots en los badges. |
| **6. Complejidad de runtime / ventas** | ¿Requiere otro engine gráfico o ventas B2B largas? | **#8 (Canvas/Tetris)**, **#9 (Tauri Desktop)** y **#10 (B2B)** se ejecutan tras validar tracción del núcleo. |

### 7.4 Progresión de Contenidos por Tracks (Superando el "Muro del Mes 1")

| Etapa | Duración estimada | Dinámica del contenido | Qué entrena técnicamente |
| :--- | :--- | :--- | :--- |
| **Etapa 1: Desbloqueo** | Días 1–7 | Calentamiento corto (2 min de `fff jjj`) → salto inmediato a micro-frases reales con las teclas ya aprendidas. | Fila guía, memoria muscular base y asignación de dedos por columna física (**ANSI/ISO**). |
| **Etapa 2: Puente Incremental** | Semanas 2–4 | Frases de aprendizaje positivo + micro-narraciones con incremento gradual de longitud, mayúsculas y tildes. | Fluidez continua, ritmo de espacio, `Shift` y **Unicode NFC** (`á, é, í, ó, ú, ñ`). |
| **Etapa 3: Mundo Real (Mix diario)** | Mes 2 en adelante | Playlist configurable: **Noticias por tema + Correos profesionales + Poesía/Narrativa + Código / JSON / AI Agents**. | Vocabulario real, `Enter` rítmico, puntuación (`¿? ¡! ; : —`), `@`, símbolos ASCII (`{} [] () -> ::`) y formato. |
| **Etapa 4: Maestría, Certificación y Juego** | Continuo | Inyección adaptativa de bigramas débiles + *Ghost* + **Certificación LinkedIn** + Modo Arcade (*WordTris/CodeTris*). | Velocidad sostenida (WPM neto), consistencia de cadencia (IKI) y presión arcade. |

---

## 8. Especificación Técnica Inicial del MVP (Alineada a `arch-v1.0.0`)

### 8.1 Contratos Clave del Núcleo Hexagonal (`SessionControllerPort`)
*(Consistentes 1:1 con [core-hexagonal-c4.md](./arquitectura/diagramas/core-hexagonal-c4.md) e [inventario-variables-contratos.md](./arquitectura/inventario-variables-contratos.md))*
* `loadSession(capsule: ContentCapsule, profile: KeyboardProfile, policy: ErrorPolicy): TypingSessionState` — Normaliza a NFC/ASCII, segmenta grafemas e inicializa `caretIndex = 0`.
* `processKeyInput(input: KeyInputDTO): InputResultDTO` — Resuelve teclas muertas/IME, aplica `paste` guard, valida el carácter, calcula `ikiMs`, actualiza `charStates` (`Uint8Array`) y `caretIndex`, y emite el `KeystrokeEvent`.
* `handleBackspace(deleteWord: boolean): InputResultDTO` — Gestiona borrado de carácter o palabra manteniendo trazabilidad de errores corregidos.
* `finalizeSession(): SessionSummaryDTO` — Devuelve `grossWpm`, `netWpm`, `accuracyPct`, `integrityScore` (IKI) y dispara persistencia *offline-first* en `IndexedDB` + sync asíncrono a `api-go`.

### 8.2 Estructura Final de Carpetas (Monorepo Polistack Contract-First — `ADR-0006`)

```text
app-MECANOGRAFIA/
├── .github/
│   └── workflows/
│       └── ci.yml                        # Quality Gates SWEBOK (lint, TDD, OpenAPI contract tests)
├── contracts/                            # Fuente de verdad ejecutable (Contract-First)
│   ├── openapi/v1.yaml                   # Especificación OpenAPI v1 de services/api-go
│   ├── schemas/                          # JSON Schemas compartidos (DTOs, Open Badges 3.0)
│   └── sql/001_init.sql                  # Migración inicial PostgreSQL (Cloud SQL)
├── docs/                                 # Hub de Arquitectura, 14 diagramas, ADRs, NFRs e Inventario
│   ├── index.html                        # Portal central (http://localhost:8080/docs/)
│   ├── manifest.json                     # Manifiesto auto-generado (respaldo estático)
│   ├── viewer/index.html                 # Visor interactivo Pan & Zoom con Live-Reload
│   ├── inventario/index.html             # Visor buscable del inventario Contract-First
│   ├── prompts/analisis-exploratorio.md
│   ├── analisis-exploratorio.md
│   └── arquitectura/
│       ├── adr/                          # ADR-0001 a ADR-0006 (plantilla Google Cloud)
│       ├── diagramas/                    # 14 diagramas C4 + 4+1 + ERD + STRIDE
│       ├── inventario-variables-contratos.md
│       └── nfrs-slos.md                  # 10 NFRs, SLIs, SLOs y Error Budget
├── packages/
│   ├── keyboard-layouts/                 # Geometrías ANSI, ISO (IntlBackslash), JIS + mapas de dedos
│   ├── typing-engine/                    # Núcleo hexagonal puro (0 DOM — TS FSM -> Rust/WASM)
│   └── content-packs/                    # Cápsulas semilla offline (Progresivo, Poesía, Correos, C/C++/Lisp, JSON/AI)
├── apps/
│   └── web/                              # Frontend SPA/PWA (TypeScript + SolidJS + Landing + Board + IndexedDB)
├── services/
│   ├── api-go/                           # Core API en Go (Cloud Run: merge-guest, sessions, ghosts, Open Badges 3.0)
│   └── analytics-py/                     # Worker Python (Cloud Run Jobs: bigramas BigQuery, noticias, auditoría IKI)
├── infra/
│   └── gcp/                              # Terraform (Cloud Run, Cloud SQL, CDN, Pub/Sub, BigQuery, Secret Manager)
└── scripts/
    └── docs-server.py                    # Servidor local de documentación con auto-descubrimiento
```

### 8.3 Hoja de Ruta Alineada al Semáforo (Fase 1 MVP → Fase 2 V1.1 → Fase 3 V2)
* 🟢 **Sprint 1 — Scaffold, Contratos, Motor *Code→Diagrama*, CI y Core Hexagonal (Ítem #1 — ver [sprint-01.md](./pm/sprint-01.md)):** Generar el monorepo (`contracts/`, `.github/workflows/ci.yml`, `packages/keyboard-layouts`, `packages/typing-engine`), motor automático `scripts/sync-architecture.py` (sincronía SQL → ERD + SemVer), puertos hexagonales (`SessionControllerPort`, `ClockPort`), `paste` guard + captura `ikiMs` y pasar el 100% de la matriz TDD de 9 casos borde.
* 🟢 **Sprint 2 — Landing *Try-before-Login*, Board `< 16 ms` y 4 Tracks MVP (Ítems #2, #3 y #4):** Construir `apps/web` (SolidJS) con Landing interactiva sin registro, persistencia *Guest* en `IndexedDB`, teclado visual ANSI/ISO, resaltado de sintaxis y `packages/content-packs` (**Progresivo `jjj/kkk` → Frases/Poesía/Correos + Código C/C++/Lisp + AI-Era JSON/Scripts/Prompts**).
* 🟢 **Sprint 3 — OpenAPI v1, `api-go`, Guest Merge y GCP Base:** Implementar `contracts/openapi/v1.yaml`, `001_init.sql`, `services/api-go` (`POST /v1/auth/merge-guest`, `POST /v1/sessions` con puerto `TelemetryPublisherPort` listo para enchufar Pub/Sub en Fase 2 según `ADR-0004`) y base `infra/gcp/` en Terraform (`min-instances=0`).
* 🟢 **Sprint 4 — Cierre Fase 1 (E2E `< 16 ms`, SLOs y Deploy `dev/staging`):** Validar `NFR-01` (`< 16 ms P99`) con Playwright, probar flujo *offline-first* completo y publicar MVP en Cloud CDN + Cloud Run.
* 🟡 **Fase 2 (V1.1 — Siguiente ola):** Curador diario de noticias (`analytics-py`), *Ghost* asíncrono y **Certificación LinkedIn (Open Badges 3.0 + Ed25519 + auditoría IKI)**.
* 🟠 **Fase 3 (V2 — Evolución):** Modo Arcade adaptativo (*WordTris / CodeTris* en Canvas 2D) + empaquetado Desktop con Tauri y migración del core a **Rust/WASM**.

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Draft | Análisis exploratorio inicial, benchmark Steam/Microsoft/Google/Indie y arquitectura GCP base. |
| `v1.1.0` | 2026-12-30 | En revisión | Tabla final de 11 Océanos Azules + Océano Rojo con semáforo, tiempos SWEBOK/GCP y progresión de contenidos. |
| `v1.2.0` | 2026-12-30 | Baseline | Actualización del diagrama de flujo en tiempo real y enlace al entregable técnico extendido. |
| `v1.3.0` | 2026-12-30 | Baseline | Alineación Contract-First de Sección 8: contratos hexagonales, scaffold con `contracts/` + `.github/` + `content-packs/` (`ADR-0006`) y Sprints corregidos al semáforo (WordTris movido a Fase 3). |
| `v1.4.0` | 2026-12-30 | Baseline | Incorporación del motor automático *Code → Diagrama* (`scripts/sync-architecture.py`) en Sprint 1 y enlace al plan detallado en `docs/pm/sprint-01.md`. |
| `v1.4.1` | 2026-12-30 | Baseline | Alineación de Sección 1 (Resumen Ejecutivo) con `ADR-0001` (`TS FSM → Rust/WASM`) y `ADR-0002` (`SolidJS`). |
