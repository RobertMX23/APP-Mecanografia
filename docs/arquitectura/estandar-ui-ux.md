# Estándar de Diseño UI/UX (Google Material Design 3 · W3C WCAG 2.1 AA · Apple HIG)

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.0.23`  
**Estado:** `Baseline`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2027-01-02`  
**Propósito:** Fijar las reglas visuales, tipográficas, de contraste y geometría ergonómica para `apps/web` (`ADR-0002`) y futuros clientes.

---

## 1. Contraste y Paleta Semántica (W3C WCAG 2.1 AA + Regla 60-30-10)
* **Contraste mínimo obligatorio:** **`4.5:1`** en texto normal y labels secundarios; **`3:1`** en encabezados grandes y componentes interactivos.
* **Modo Foco (Zen al teclear):** Nunca reducir la opacidad de la barra superior por debajo de **`0.78`** para preservar legibilidad WCAG AA.
* **Regla 60-30-10:** 60% fondo neutro, 30% superficies con elevación tonal diferenciada, 10% acento primario (caret, tecla objetivo y CTA).

| Token Semántico | Tema Oscuro | Tema Claro | Tema Terminal | Uso |
| :--- | :---: | :---: | :---: | :--- |
| `--bg` *(Fondo 60%)* | `#0b0f14` | `#f5f7fa` | `#060a07` | Lienzo principal |
| `--surface` *(Elevación 1)* | `#141a22` | `#ffffff` | `#0c140e` | Tarjetas (Topbar, HUD, Board, Teclado) |
| `--surface-2` *(Elevación 2)* | `#1c2430` | `#eef2f6` | `#132217` | Teclas, controles y badges |
| `--text` *(Primario >= 12:1)* | `#f0f4f8` | `#111827` | `#e2ffe8` | Encabezados, texto activo y métricas |
| `--muted` *(Secundario >= 4.8:1)* | `#a3b3c6` | `#4b5563` | `#8bc498` | Subtítulos, labels y texto pendiente |
| `--accent` *(10%)* | `#58a6ff` | `#0969da` | `#39ff14` | Caret, tecla objetivo, chip activo |
| `--green` / `--red` / `--amber` | `#3fb950` / `#f85149` / `#e3b341` | `#15803d` / `#dc2626` / `#b45309` | `#39ff14` / `#ff5555` / `#f1fa8c` | Acierto / Error / Corregido o IKI medio |

---

## 2. Escala Tipográfica y Rejilla (`8pt Grid` — Material Design 3)
* **Encabezado Principal (`Title Large`):** `18px`, peso `800`, tracking `-0.01em`.
* **Encabezado de Sección / Board (`Title Small`):** `13px`, peso `600`, siempre anclado en la parte superior de la tarjeta (`align-items: flex-start`, cero huecos vacíos superiores).
* **Superficie de Mecanografía (`Typing Display`):** `24px` monoespaciada (`JetBrains Mono / Cascadia Code`), `line-height: 1.7`.
* **Semáforo de Estados de Carácter (WCAG 2.1 AA Criterio 1.4.1 — Uso del Color):**
  * `CORRECT` (acierto limpio): solo texto `--green`, sin fondo ni borde.
  * `CORRECTED` (error corregido tras `Backspace`): texto `--amber` + fondo `--amber-soft`, sin subrayado.
  * `ERROR` (error sin corregir): texto `--red` + fondo `--red-soft` + **`border-bottom: 2px solid var(--red)`** *(prohibido usar `text-decoration: underline` para evitar recortes `skip-ink` en letras con descendente `j, g, p, q, y` — `BUG-006`)*.
  * `DELIM` (delimitadores pendientes `{ } [ ] " :` en código/JSON): texto `--purple` *(prohibido `--cyan` para no confundirse con `--green` — `BUG-007`)*.
* **Labels y Controles (`Label Medium`):** mínimo **`12px`** (prohibido usar `< 11px` en controles interactivos); altura uniforme de botones/selects `34px–36px`.

---

## 3. Estándar Geométrico del Teclado Visual (`15.0u` Rectángulo Perfecto)
* Toda fila física (`row 0` a `row 4`) en **ANSI**, **ISO** y **JIS** debe sumar **exactamente `15.0` unidades (`15.0u`)** de ancho total.
* En el renderizador (`VisualKeyboard.tsx`), cada tecla usa ancho proporcional (`flex: <widthUnits> 1 0`) dentro de un contenedor uniforme (`max-width: 820px`), garantizando bordes izquierdo y derecho 100% alineados en las 5 filas.
* Esta invariante (`sum(row) === 15.0`) se valida automáticamente con **test unitario de regresión** en `packages/keyboard-layouts/tests/layouts.test.ts`.
* **Guía animada de manos translúcidas (`UX-07`):** Overlay SVG nativo (`pointer-events: none`, 0 dependencias externas) sincronizado por coordenadas exactas `15.0u` y `resolveFingerForCode()`, que extiende el dedo asignado hasta la tecla objetivo (y el meñique opuesto a `Shift` en mayúsculas/símbolos), con interruptor activable/desactivable en la cabecera del teclado.

---

## 4. Pantalla de Resultados / Resumen de Sesión (M3 + NN/g)
* **Encabezado anclado arriba (`justify-content: flex-start`):** sin bloques vacíos arriba/abajo.
* **Jerarquía de métricas en 2 niveles:** 3 KPIs *Hero* destacados (`34px`: **WPM Neto**, **Precisión**, **CPM**) con subtítulos de `12.5px` y barra secundaria compacta de 1 línea (`14.5px`: **WPM Bruto**, **Errores `X corregidos · Y sin corregir`**, **Integridad IKI**).
* **Lenguaje humano sin abreviaturas forzadas (NN/g):** cuando haya espacio disponible, escribir palabras completas (`corregidos`, `sin corregir`, `por minuto`, `IKI Promedio`, singular/plural natural `1 sesión` / `N sesiones`), evitar jerga técnica (`IndexedDB`) y formatear latencias `>= 1000 ms` en segundos (`5.1 s`).
* **Panel diagnóstico de 2 columnas:** lado izquierdo **Teclas con error (para repaso)** y lado derecho **Teclas más lentas (Ritmo IKI)**.
* **Borde semántico según precisión:** verde (`>= 95%`), ámbar (`80%–94.9%`) o rojo/alerta (`< 80%`) priorizando el botón **Repasar errores**.
* **Diferenciación visual de contenedores en Hub (`UX-06`):**
  * **Modos rápidos** (acción inmediata): tarjetas con acento superior de color (`border-top: 3px solid`), ícono destacado y título `16px`.
  * **Tracks del catálogo** (currículo progresivo): tarjetas con franja lateral de color por categoría (`border-left: 3.5px solid`), insignia cromática, título `16px` y barra de progreso contrastada.
  * **Títulos de sección:** encabezado de página `24px`, título de sección `15px` en mayúsculas suaves con separador, y un único botón primario por vista para evitar competencia visual.
  * **Estados bloqueados RBAC / *Metered Guest Trial* (`ADR-0004 v1.0.4`):** tarjetas, chips y botones restringidos a cuenta gratuita muestran indicador `🔒` con atenuación controlada (`opacity: 0.75–0.88`, `white-space: nowrap` en pills) y al interactuar abren `AuthModal` con `.auth-gate-banner` explicando la razón exacta.
  * **Sesión expirada (`401`) e hidratación de estadísticas (`BUG-012`):** si el JWT expira o es rechazado por `api-go`, la UI limpia el estado local obsoleto (sin sesiones "fantasma") y abre `AuthModal` con aviso claro; al iniciar sesión, **Estadísticas** e **Inicio** se hidratan automáticamente desde `recent_sessions[]` en PostgreSQL.

---

## 6. Arquitectura de Navegación y *State Restoration* (Material Design 3)

Cada opción del menú lateral (`SidebarNav.tsx`) es un **Destino de Primer Nivel (*Top-Level Destination*)** con responsabilidad única:
* **Inicio:** resumen ejecutivo y acceso rápido a continuar el programa.
* **Práctica:** *workspace* de acción inmediata (`READY` para teclear; el historial retrospectivo vive en **Estadísticas**).
* **Biblioteca:** exploración, filtrado y textos personalizados.
* **Estadísticas / Medallas / Competencia / Equipos B2B:** vistas especializadas independientes.

### Regla obligatoria de *State Restoration* al re-entrar a `Práctica` (`apps/web/src/utils/practice-navigation.ts`)
1. **Sesión anterior `COMPLETED` (`lastSummary !== null`) sin examen activo:** el resumen es un recibo transitorio (*Post-Task Receipt*); al volver desde otro destino del menú se limpia `lastSummary` y se carga en `READY` el **siguiente ejercicio no completado** permitido por el rol del usuario (o la cápsula activa en `READY` si ya completó el 100%, nunca `undefined`), mostrando un aviso discreto con enlace rápido a **Biblioteca**.
2. **Sesión en curso (`TYPING`):** se preserva el avance actual (*State Preservation*).
3. **Examen oficial activo (`activeChallenge !== null`):** se mantiene el examen en curso sin reiniciarlo.
4. **Pre-Start Overlay *Keyboard-First* + Cuenta Regresiva `3 · 2 · 1` (`apps/web/src/utils/ready-gate.ts`):** por defecto al cargar una cápsula el tablero arranca en `ARMED` mostrando la lección sugerida, guía de manos en `ASDF · JKLÑ` y acceso a **Biblioteca**, bloqueando toques accidentales hasta confirmar con **`Enter`** (o clic en `Comenzar`) → cuenta regresiva rápida `3 · 2 · 1` (`550 ms`/paso, cancelable con `Esc`). Incluye toggle persistente en `localStorage` (`⏱ 3-2-1: Sí` / `⚡ Inicio directo`) para usuarios avanzados.

---

## 7. Tabla Maestra de Estilos, Layout y Tokens de las 8 Vistas (*Design System Contract*)

Todas las vistas heredan la paleta global de [styles.css](../../apps/web/src/styles.css) (60-30-10, 3 temas: Oscuro/Claro/Terminal, WCAG 2.1 AA verificado en CI por `@axe-core/playwright`) y el mapa único `TRACK_VISUAL_META` ([track-theme.ts](../../apps/web/src/utils/track-theme.ts)):
* **Mapa semántico de 7 tracks:** `fundamentos=blue` · `positivo=green` · `poesia=purple` · `correo=amber` · `codigo=cyan` · `ai_agents=red` · `bilingue=teal`.

| # | Vista | Plantilla / Shell | Componentes y Tokens Obligatorios | Regla de Consistencia |
| :-: | :--- | :--- | :--- | :--- |
| **0** | **Landing Pública** (`LandingView`) | Full-bleed centrado (sin sidebar) | Hero tipográfico + CTA primario `--accent` + 4 cards de propuesta con pills semánticos | 0 muros de registro; 1 clic a *Guest*. |
| **1** | **Inicio** (`HomeView`) | App Shell (`SidebarNav` + `TopBar`) | 4 `mode-card` (borde superior `3px`) + grilla de **7 `track-card`** (`TRACK_VISUAL_META`, borde izquierdo `3px`) | Debe reflejar el 100% de tracks del catálogo (`7/7`, `21` ejercicios). |
| **2** | **Práctica** (`TypingBoard` + `VisualKeyboard`) | App Shell + Focus Mode (`opacity ≥ 0.78`) | `LiveHud` + `TypingBoard` (Pre-Start Overlay `3-2-1` + Ghost carril superior) + `VisualKeyboard` `15.0u` + `HandGuideOverlay` | `< 16 ms` P99; *State Restoration* al re-entrar. |
| **3** | **Biblioteca** (`LibraryView`) | App Shell (`page-panel`) | Chips de filtro derivados de `TRACK_VISUAL_META` (`7` tracks + `Todos`) + búsqueda + grilla `catalog-card` con borde izquierdo `3px` + `track-pill` + `Nivel X` (`nowrap`) | Mismo código de color por track que **Inicio**; 0 saltos de línea en badges. |
| **4** | **Estadísticas** (`StatsView`) | App Shell (`page-panel`) | KPIs (`summary-hero-box`) + lista de sesiones recientes + `weak_key_profiles` (EMA) + CTA a Práctica | Fuente única de resultados históricos retrospectivos. |
| **5** | **Medallas** (`BadgesView`) | App Shell (`page-panel`) | Examen Oficial (banner TTL `cert-active-bar`) + tarjetas Open Badges 3.0 + botón LinkedIn + verificador público Ed25519 (`0` PII) | Contraste WCAG AA y trazabilidad criptográfica visible. |
| **6** | **Competencia / Arcade** (`ArcadeView`) | App Shell (`page-panel`) | Canvas 2D HiDPI 60 FPS + HUD (WPM/Tiempo/Score/Combo/Vidas) + selector `Tier 1–5 / Auto` + modalidad Supervivencia/Contrarreloj | Reutiliza `weak_key_profiles` y tokens de color del tema activo. |
| **7** | **Equipos B2B** (`OrgAnalyticsView`) | App Shell (`page-panel`) | Selector de tenant (`org_id`) + badge RBAC (`owner`/`admin`/`instructor`/`member`) + KPIs grupales + tabla `.b2b-table` | Aislamiento estricto por rol (`403 Forbidden`). |

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Baseline | Definición oficial del estándar UI/UX (Material Design 3, WCAG 2.1 AA >= 4.5:1, 8pt grid y geometría exacta de teclado 15.0u). |
| `v1.0.1` | 2026-12-30 | Baseline | Agregada regla WCAG 1.4.1 para estados de carácter (`CORRECT` / `CORRECTED` / `ERROR` con `border-bottom` uniforme — `BUG-006`). |
| `v1.0.2` | 2026-12-30 | Baseline | Agregada Sección 4: estándar UX/UI de Pantalla de Resultados (3 KPIs Hero, panel diagnóstico 2 columnas, lenguaje humano y borde semántico — `UX-05`). |
| `v1.0.3` | 2026-12-30 | Baseline | Ajustada proporción tipográfica de Resultados (`34px` Hero / `14.5px` secundaria / `13.5px` pills) y regla de palabras completas sin abreviaturas forzadas. |
| `v1.0.4` | 2026-12-30 | Baseline | Regla cromática para delimitadores de código/JSON: usar `--purple` (nunca `--cyan`) para diferenciar claramente de `--green` (`BUG-007`). |
| `v1.0.5` | 2026-12-30 | Baseline | Diferenciación visual entre Modos rápidos y Tracks del catálogo (`UX-06`: acentos cromáticos, íconos, escala tipográfica `24px`/`16px`/`13.5px` y CTA primario único). |
| `v1.0.6` | 2026-12-30 | Baseline | Agregada guía animada de manos translúcidas SVG (`UX-07`: `HandGuideOverlay.tsx`, 0 dependencias, soporte ANSI/ISO/JIS y `Shift` automático). |
| `v1.0.7` | 2026-12-31 | Baseline | Documentados estados visuales bloqueados `🔒` (RBAC / *Metered Guest Trial* `1cc8475`), `.auth-gate-banner` y regla `white-space: nowrap` en `.track-pill`. |
| `v1.0.8` | 2026-12-31 | Baseline | Documentado patrón UX de expiración de sesión (`401` → limpieza + `AuthModal`) e hidratación de **Estadísticas** / **Inicio** desde `recent_sessions[]` (`BUG-012`, `34e1e0d`). |
| `v1.0.9` | 2026-12-31 | Baseline | Agregado **Ghost Caret** GPU (`translate3d` en `requestAnimationFrame`, `--purple` translúcido `opacity: 0.72`, `0` re-renders reactivos) + toggle `👻 Ghost` en `TypingBoard.tsx` (`T-41`, `f1f39c2`). |
| `v1.0.10` | 2026-12-31 | Baseline | Agregado cronómetro **`Tiempo`** (`UX-08`, `c16f101`) en vivo en `LiveHud.tsx` (`100 ms` sin afectar `< 16 ms`) y duración total (`elapsedMs`) en la barra secundaria de `SessionSummary.tsx`. |
| `v1.0.11` | 2026-12-31 | Baseline | Agregado **Ghost Hook (`UX-09`)** en `SessionSummary.tsx`: banner semántico de 4 estados (`new_record_saved`, `guest_victory_hook` con CTA de registro, `speed_without_accuracy` y `ghost_won`). |
| `v1.0.12` | 2026-12-31 | Baseline | **Ghost en Nivel Superior (`UX-10`):** marcador flotante `👻` con puntero sobre la línea (`offsetTop - 22px`, `line-height: 2.05`), selector de modo (`Off` / `Tu récord` / `Pacer 45` / `Pacer 60`) y badge `🏆 XX WPM` por ejercicio. |
| `v1.0.13` | 2026-12-31 | Baseline | Sincronizado con `BUG-016` (`728c42e`): cliente web `apps/web` enruta `/v1/` same-origin vía Nginx hacia `api-go:8080` (0 latencia CORS). |
| `v1.0.14` | 2026-12-31 | Baseline | Sincronizado con `T-44` (`9aeb477`, `v1.1.0`): vista dedicada `BadgesView.tsx` (Modo Certificación Oficial con banner TTL, tarjetas Open Badges 3.0, botón "Añadir a LinkedIn" y verificador público Ed25519 `0` PII). |
| `v1.0.15` | 2026-12-31 | Baseline | Sincronizado con `T-45` (`0b90610`, Fase 3): vista `ArcadeView.tsx` Canvas 2D HiDPI a 60 FPS (WordTris / CodeTris, HUD de puntaje/combo/vidas, chips de `weak_key_profiles` y partículas). |
| `v1.0.16` | 2026-12-31 | Baseline | Sincronizado con `FEAT-45.1` (`54b99b0`): selector adaptativo `Auto (mi nivel) / Tier 1..5` e indicador de Tier activo en `ArcadeView.tsx`. |
| `v1.0.17` | 2026-12-31 | Baseline | Sincronizado con HUD Arcade: métricas en vivo de **WPM** y **Tiempo** + selector de modalidad **Supervivencia (incremental)** / **Contrarreloj (60 s)** en `ArcadeView.tsx`. |
| `v1.0.18` | 2027-01-01 | Baseline | Sincronizado con `T-49` (`2357bc8`, Fase 4 B2B): nueva vista `OrgAnalyticsView.tsx` (`Equipos B2B` en sidebar) con selector de tenant, badge RBAC, KPIs del grupo y tabla `.b2b-table`. |
| `v1.0.19` | 2027-01-02 | Baseline | Sincronizado con `T-50` (`1f5318c`, cierre `50/50`): panel `.bilingual-hint-box` con toggle de traducción paralela `ES ↔ EN` en `TypingBoard.tsx` (`0` ms añadidos al loop `< 16 ms`). |
| `v1.0.20` | 2027-01-02 | Baseline | **FASE-A WCAG 2.1 AA automatizado (`@axe-core/playwright`):** corregido contraste de `.track-pill-*` y `.track-icon-*` (`color: var(--text)` + borde de acento, `> 10:1`) y agregada suite E2E `apps/web/e2e/accessibility.spec.ts` (`0` violaciones `critical`/`serious` en las 7 vistas). |
| `v1.0.21` | 2027-01-02 | Baseline | Agregada **Sección 6 (Arquitectura de Navegación y *State Restoration* — Material Design 3)**: limpieza automática del recibo `SessionSummary` al re-entrar a `Práctica`, carga del siguiente ejercicio recomendado (`practice-navigation.ts`) y test E2E de transición de estado. |
| `v1.0.22` | 2027-01-02 | Baseline | Agregado **Pre-Start Overlay *Keyboard-First* (`Enter` → `3 · 2 · 1 · GO`)** con contexto de lección sugerida, enlace a Biblioteca y toggle persistente `3-2-1 / Inicio directo` (`ready-gate.ts` + E2E Playwright WCAG 2.1 AA). |
| `v1.0.23` | 2027-01-02 | Baseline | Homologado el *Design System* entre **Inicio** y **Biblioteca** mediante `TRACK_VISUAL_META` (`7` tracks incluyendo `Bilingüe=teal`, `21/21` ejercicios), corregido `nowrap` en `Nivel X` y agregada **Sección 7 (Tabla Maestra de Estilos de las 8 Vistas)**. |
