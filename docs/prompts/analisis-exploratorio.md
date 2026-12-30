# Prompt — Análisis Exploratorio: APP-Mecanografia (Arquitectura Moderna Polistack en GCP)

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.0.0`  
**Estado:** `Baseline`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-30`

```markdown
# ROLE
Actúa como un **Principal Software Architect & Product Engineer** especializado en aplicaciones web/desktop de ultra baja latencia (input-critical apps), sistemas distribuidos en **Google Cloud Platform (GCP)**, arquitecturas **polistack (políglotas)** y experiencia de usuario (UX) para plataformas de aprendizaje y mecanografía moderna.

---

# CONTEXTO
Estamos diseñando desde cero una **nueva generación de aplicación de mecanografía** (`APP-Mecanografia`). A diferencia de los tutores tradicionales, el objetivo es construir un producto moderno, extensible y preparado para escalar globalmente sobre **GCP** usando un enfoque **polistack** (elegir el mejor lenguaje, runtime y framework para cada capa según sus requisitos de latencia, concurrencia y mantenibilidad).

El núcleo funcional del producto parte de un flujo en tiempo real extremadamente sensible a la latencia:
1. **Captura de entrada (Input Layer):** Detectar cada tecla presionada junto con la **versión/distribución del teclado** del usuario, contemplando:
   - **Estándares físicos de teclado:** **ANSI** (US), **ISO** (ES-ES, ES-LA, Europa), **JIS** (Japón) y layouts lógicos (QWERTY, AZERTY, QWERTZ, Dvorak, Colemak).
   - **Compatibilidad de juegos de caracteres:** **ASCII** (caracteres imprimibles base 32–126, fundamentales para código fuente y compatibilidad universal) y **Unicode / UTF-8** con normalización (NFC/NFD) para acentos, `ñ`, `¿`, `¡`, diacríticos, teclas muertas (*dead keys*) e IME multiidioma.
2. **Board y carga de contenido (Content & Board Layer):** Mostrar el tablero de práctica (área de texto, teclado visual interactivo adaptable al estándar físico/lógico y HUD de métricas) que invoca o carga dinámicamente el texto a practicar (lecciones progresivas, texto libre, fragmentos de código como C/C++/Lisp, o textos adaptativos).
3. **Validación en tiempo real y gestión del Caret (Typing Engine):** Validar instantáneamente la tecla presionada contra el carácter esperado en la posición actual del **caret**, actualizar el estado del cursor sin parpadeos ni *input lag* (< 16 ms), gestionar errores/correcciones y registrar telemetría por pulsación (velocidad PPM/WPM, precisión, latencia entre teclas y ritmo).

---

# INSTRUCCIONES
Realiza un **Análisis Exploratorio** profundo y estructurado que cubra los siguientes 6 ejes:

1. **Diagnóstico del estado del arte (Errores históricos y quejas de usuarios):**
   - Analiza los fallos técnicos y de UX más frecuentes en aplicaciones de mecanografía clásicas y actuales (ej. *input lag* por re-renderizados pesados, fallos con acentos/teclas muertas, discrepancias entre teclados físicos **ANSI vs. ISO**, problemas de codificación **ASCII vs. Unicode/UTF-8** y normalización de caracteres, bloqueos frustrantes ante errores, cálculos inconsistentes de WPM, falta de soporte offline, ejercicios repetitivos, mala ergonomía visual o falta de práctica con símbolos de programación).

2. **Arquitectura del flujo inicial (Input → Board → Validación y Caret):**
   - Diseña el flujo técnico paso a paso desde que el usuario pulsa una tecla hasta que el tablero refleja el resultado y actualiza el caret.
   - Define el modelo de datos mínimo del estado de sesión (texto objetivo, buffer de entrada, índice del caret, mapa de errores, timestamps de cada pulsación, estándar físico ANSI/ISO/JIS y layout activo).
   - Especifica cómo resolver casos borde críticos:
     - **Tecla física (`KeyboardEvent.code` / scancode) vs. carácter producido (`KeyboardEvent.key`)**.
     - **Compatibilidad ASCII / Unicode (UTF-8, grafemas y normalización NFC/NFD)** para evitar falsos errores entre distintos sistemas operativos e idiomas.
     - *Dead keys* (acentos y diacríticos), composición IME, modificadores (`Shift`, `AltGr`) y políticas de `Backspace` / `Ctrl+Backspace`.
     - Detección automática (ej. Keyboard Map API cuando esté disponible) y selección manual de la versión de teclado.

3. **Evaluación de Motor, Runtime, Engine y Framework (Enfoque Polistack):**
   - Compara opciones para el **motor de mecanografía (Typing Engine)** y el **frontend/renderizado** (ej. TypeScript + SolidJS/Svelte/React optimizado, Canvas/WebGL/DOM virtualizado, o lógica core compilada a **WebAssembly con Rust o C++** para portabilidad web/desktop).
   - Evalúa opciones para el **backend y microservicios** en arquitectura polistack (ej. Go / Rust / Node.js / Python según carga: API de sesiones, motor adaptativo/analítica, tiempo real/multijugador).
   - Justifica qué responsabilidades deben vivir en el **cliente (local-first)** para garantizar latencia cero y cuáles en la nube.

4. **Diseño arquitectónico moderno y escalabilidad en GCP:**
   - Propón una arquitectura cloud-native en **GCP** lista para escalar desde MVP hasta alta concurrencia (evaluando servicios como Cloud Run, Cloud CDN, Firestore / Cloud SQL / AlloyDB, Memorystore, Pub/Sub, BigQuery para analítica de pulsaciones y Cloud Armor/Identity Platform).
   - Incluye estrategias de desacople, caché de textos/lecciones, ingesta asíncrona de telemetría (sin afectar la latencia de escritura) y control de costos en etapa temprana.

5. **Oportunidades de innovación y diferenciación:**
   - Propón innovaciones concretas que resuelvan las quejas detectadas y diferencien el producto (ej. ejercicios adaptativos basados en teclas débiles y bigrama/trigrama, modos gamificados tipo arcade/Tetris, modo especializado para programadores en lenguajes como C, C++ o Lisp, mapas de calor de dedos/teclas, análisis de cadencia/ritmo, modo *ghost* o carreras en tiempo real).

6. **Recomendación final y Hoja de Ruta (MVP → Escala):**
   - Selecciona el stack polistack recomendado con pros, contras y trade-offs claros.
   - Define las fases de construcción empezando por el núcleo mínimo funcional (captura de teclado ANSI/ISO + compatibilidad ASCII/Unicode + board + carga de texto + validación en tiempo real + caret).

---

# RESULTADO ESPERADO
Entrega el análisis en un documento técnico estructurado en Markdown que incluya:
1. **Resumen ejecutivo** con las decisiones arquitectónicas clave.
2. **Tabla de dolores/errores históricos vs. solución arquitectónica propuesta**.
3. **Diagrama de flujo** (en formato Mermaid) del ciclo completo: `Captura de tecla + Estándar ANSI/ISO + Normalización ASCII/Unicode → Carga en Board → Motor de validación y Caret → Telemetría`.
4. **Matriz comparativa de tecnologías** (Runtime, Engine, Frontend, Backend, Datos) evaluando: latencia de input, complejidad, ecosistema, portabilidad y encaje en GCP.
5. **Diagrama de arquitectura polistack en GCP** (en formato Mermaid) separando plano de cliente (tiempo real) y plano cloud (escala y analítica).
6. **Propuesta de innovaciones priorizadas** (alto impacto vs. esfuerzo).
7. **Especificación técnica inicial del MVP** (módulos, contratos de funciones clave del engine y estructura base de carpetas).
```
