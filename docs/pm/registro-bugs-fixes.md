# Registro Centralizado de Bugs y Fixes (Estándar IEEE 1044 / SWEBOK)

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.2.11`  
**Estado:** `Baseline`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-31`  
**Guía de Agentes:** [AGENTS.md](../../AGENTS.md)

---

## 1. Estándar de Gestión de Defectos
1. **ID correlativo único:** `BUG-001`, `BUG-002`, `BUG-003`... (acumulativo durante toda la vida del proyecto).
2. **Niveles de severidad:**
   * 🔴 **Crítica (P0):** Caída de app, pérdida de datos o fallo de seguridad/antifraude.
   * 🟠 **Alta (P1):** Cálculo erróneo de métricas, bloqueo de escritura o ruptura de teclado ANSI/ISO.
   * 🟡 **Media (P2):** Degradación UX/UI o etiqueta incorrecta sin pérdida funcional.
   * 🟢 **Baja (P3):** Ajuste cosmético menor.
3. **Regla de Cierre (Definition of Done de un Bug):**
   * Evaluar explícitamente si impacta `contracts/`, `ADRs` o `inventario-variables-contratos.md`.
   * Ningún bug de lógica (`packages/*`, `services/*`) se marca `✅ Cerrado` sin **test de regresión en verde**.
   * Registrar el **commit SHA** de cierre.

---

## 2. Bitácora Acumulativa de Bugs

| ID | Severidad | Sprint / Módulo | Síntoma y Causa Raíz | Impacto en Contratos / ADRs | Corrección y Test de Regresión | Estado / Commit |
| :-: | :---: | :--- | :--- | :---: | :--- | :---: |
| **`BUG-001`** | 🟠 Alta | Sprint 2.5 · `packages/typing-engine` | **WPM divergía entre HUD (`8`) y Resumen (`27.7`):** Al pulsar teclas tras `COMPLETED`, `buildIgnoredResult` recalculaba métricas usando `nowMs` en vez de congelar en `completedAtMs`. | Ninguno | Congelado `effectiveNowMs = completedAtMs` en `session-engine.ts` + test de regresión (`+15 s`) en `typing-engine.test.ts`. | ✅ Cerrado (`253e195`) |
| **`BUG-002`** | 🟡 Media | Sprint 2.5 · `packages/keyboard-layouts` | **Fila numérica mostraba códigos crudos (`Backquote`, `Digit1`–`Digit0`):** Faltaban etiquetas de fila numérica y teclas de control en `logical.ts`. | Ninguno | Completados mapas de fila numérica y controles (`es-LA`, `es-ES`, `en-US`, `colemak`) + `resolveCodeForChar` + `formatCodeDisplayLabel` + test en `layouts.test.ts`. | ✅ Cerrado (`253e195`) |
| **`BUG-003`** | 🟠 Alta | Sprint 2.5 · `keyboard-layouts` / `apps/web` | **Teclado visual desalineado en sus 5 filas:** Fila guía ISO sumaba `13.75u` y fila espacio `12.5u` frente a `15.0u`, desplazando las columnas (`ASDF`/`JKLÑ`). | Ninguno *(nuevo `estandar-ui-ux.md`)* | Estandarizadas las 5 filas a `15.0u` exactos (ANSI/ISO/JIS) en `physical.ts` + `flex: <widthUnits>` en `VisualKeyboard.tsx` + test de regresión (`sum(row) === 15.0`) en `layouts.test.ts`. | ✅ Cerrado (`d307091`) |
| **`BUG-004`** | 🟡 Media | Sprint 2.5 · `apps/web` | **Hueco vacío arriba del Board y contraste bajo en Modo Foco (`opacity: 0.42`):** `justify-content: center` desplazaba el encabezado hacia el centro y los labels quedaban debajo de WCAG AA. | Ninguno *(nuevo `estandar-ui-ux.md`)* | Encabezado `board-meta` anclado arriba, texto a `24px`, paleta Material Design 3 / WCAG 2.1 AA (`>= 4.5:1`) y Modo Foco a `0.78` en `styles.css`. | ✅ Cerrado (`d307091`) |
| **`BUG-005`** | 🟠 Alta | Sprint 2.5 · `typing-engine` / `apps/web` | **`Backspace` borraba el rastro visual del error (`ERROR` → `PENDING` → `CORRECT` verde):** Al retroceder y corregir, `wasPreviouslyError` resultaba `false` y el carácter volvía a verde en vez de ámbar (`CORRECTED`). Además faltaban métricas estándar (`CPM`, desglose `correctedErrors`/`uncorrectedErrors`) y flujo de **Repasar errores**. | Menor (`inventario-variables-contratos.md v1.0.4`: `everErrored`, `cpm`, `correctedErrors`, `uncorrectedErrors` en Core DTOs; 0 breaking changes en SQL/OpenAPI) | Agregado `everErrored: Uint8Array` en `session-engine.ts`, bloqueo de `Backspace` en `strict`, `CPM` + desglose de errores + botón **Repasar errores** en `apps/web` + test de regresión (`19/19` TDD). | ✅ Cerrado (`83e3f45`) |
| **`BUG-006`** | 🟢 Baja | Sprint 2.5 · `apps/web` (`styles.css`) | **Subrayado rojo recortado como "punto" en letras con descendente (`j`, `g`, `p`, `q`, `y`):** `text-decoration: underline` + `text-decoration-skip-ink: auto` cortaba la línea roja al cruzar la colita de la `j`. | Ninguno *(actualizado `estandar-ui-ux.md v1.0.1` — regla WCAG 1.4.1)* | Reemplazado `text-decoration: underline` por `border-bottom: 2px solid var(--red)` en `.char.error` y retirada línea inferior en `.char.corrected` (Opción A: verde limpio / ámbar fondo suave / rojo fondo + línea recta). | ✅ Cerrado (`214d010`) |
| **`BUG-007`** | 🟡 Media | Sprint 3.5 · `apps/web` (`styles.css`) | **Delimitadores pendientes en cian (`--cyan` `#39c5cf`) se confunden con letras ya tecleadas en verde (`--green` `#3fb950`):** En cápsulas de Código/JSON, los símbolos `{ } [ ] " :` pendientes tenían tono muy cercano al verde de acierto. | Ninguno *(actualizado `estandar-ui-ux.md v1.0.4`)* | Cambiado `.char.delim` a `--purple` (`#a371f7` / `#7c3aed` / `#bd93f9`), opuesto al semáforo verde/ámbar/rojo, con transición limpia al teclear. | ✅ Cerrado (`e99cc1c`) |
| **`BUG-008`** | 🟢 Baja | Sprint 4 · `packages/keyboard-layouts` | **Teclas del teclado numérico mostraban códigos crudos (`Numpad0`, `NumpadSubtract`) en el Resumen IKI:** `formatCodeDisplayLabel()` no contemplaba códigos `Numpad*` al pulsar el bloque numérico. | Ninguno | Agregado mapa humano `NUMPAD_DISPLAY_LABELS` (`Num 0`–`Num 9`, `Num -`, `Num +`, `Num *`, `Num /`, `Num .`, `Num ↵`) en `logical.ts` + test de regresión en `layouts.test.ts`. | ✅ Cerrado (`11a196d`) |
| **`BUG-009`** | 🟡 Media | Sprint 4 · `content-packs` / `apps/web` | **`"Probar gratis sin registro"` entraba directo a `AI Agents` en vez de elegir ejercicio:** `loadCatalogModules()` ordenaba alfabéticamente (`ai_agents` antes que `fundamentos`) y saltaba directo al Board sin mostrar el selector de ejercicios. | Ninguno | Orden pedagógico fijo en `catalog-loader.ts` (`fundamentos` primero) + `"Probar gratis sin registro"` abre **Inicio (Centro de Entrenamiento)** para elegir modo/track + test TDD. | ✅ Cerrado (`b68280b`) |
| **`BUG-010`** | 🟠 Alta | Sprint 4 · `typing-engine` / `apps/web` | **`WPM Neto (203)` y `CPM (1052)` inflados con `0.0%` precisión en `Modo Strict` + falta aviso de `Shift`:** Al pulsar repetidamente una tecla errónea en `strict` (ej. `l` en vez de `L` mayúscula), `totalTyped` sumaba todos los fallos mientras `uncorrectedErrors` solo descontaba `1` posición; además el teclado visual no resaltaba `Shift` para mayúsculas. | Ninguno | Corregido `metrics.ts` (`netWpm = max(0, (correctTyped/5 - uncorrectedErrors) / min)` y `cpm = correctTyped / min`, garantizando `0` con `0%` precisión) + aviso `Shift + [L]` en `VisualKeyboard.tsx` + test de regresión TDD (`29/29`). | ✅ Cerrado (`77823b6`) |
| **`BUG-011`** | 🟡 Media | Sprint 4 · `apps/web` (`IndexedDB` / `styles.css`) | **Fuga de historial local tras `"Cerrar sesión"` + pill `🔒 Developer` partido en 2 líneas:** `handleSignOut()` solo limpiaba el token de `localStorage` y dejaba sesiones previas en `IndexedDB`, mostrándolas al siguiente visitante Guest (`NFR-08`). | Ninguno | Agregado `clearLocalSessions()` en `IndexedDbStorageAdapter` invocado en `handleSignOut()` (reset a `0 / 3` limpio) + `white-space: nowrap; flex-shrink: 0` en `.track-pill`. | ✅ Cerrado (`1408af8`) |
| **`BUG-012`** | 🟠 Alta | Sprint 4 · `api-go` / `apps/web` | **Desfase memoria/`IndexedDB`/PostgreSQL en Login y Estadísticas:** (1) `StatsView` solo leía `IndexedDB` y aparecía vacía tras re-login porque `GET /v1/users/me/dashboard` no incluía `recent_sessions[]`; (2) un JWT expirado (`401`) dejaba la UI en estado "fantasma" autenticado sin sincronizar. | Menor (campo aditivo `recent_sessions[]` en `GET /v1/users/me/dashboard`; 0 breaking changes en SQL/OpenAPI) | Agregado `recent_sessions[]` (últimas 20 sesiones) desde PostgreSQL + logging JSON estructurado (0 tokens/PII) en `api-go`, hidratación completa de `StatsView`/`HomeView` y cierre automático de sesión fantasma ante `401` en `apps/web` + suite E2E `scripts/test-db-auth-flow.py` (`5/5` PASS) + `5/5` Go tests + `29/29` Vitest. | ✅ Cerrado (`34e1e0d`) |
| **`BUG-013`** | 🟡 Media | Gobierno PM · `docs/pm/` (`AGENTS.md`) | **Inconsistencias estructurales en tablas del Plan Maestro y Sprints (22 desviaciones):** Sprints 2–4 del Plan Maestro carecían de columna `Estado` y enlaces `./sprint-0X.md`; `sprint-04` usaba `ID Plan Maestro` en singular; `sprint-02.5`/`03.5` tenían esquemas *ad-hoc* e IDs legacy (`BUG-01`/`BUG-02`); faltaban SHAs de cierre en `sprint-02`..`04` y nota de `Sprint 3.5` figuraba `Planificado`. | Ninguno *(plantilla canónica de 7 columnas fijada en `AGENTS.md v1.2.0`)* | Homologados `plan-desarrollo-sprints.md` (`v1.7.0`) y los 6 `sprint-*.md` al esquema exacto de 7 columnas con SHAs reales en Git + validador determinista de regresión `scripts/validate-pm-docs.py` (`22 errores → 0 errores`, `EXIT=0`). | ✅ Cerrado (`06a884c`) |
| **`BUG-014`** | 🟠 Alta | CI/CD · `.github/workflows/` / `apps/web/e2e` | **GitHub Actions en rojo en `deploy-gcp.yml` y `E2E Playwright`:** (1) `deploy-gcp.yml` usaba `secrets.*` directamente en `if:` (inválido en GitHub Actions, fallando con 0 jobs en cada push); (2) `offline-sync.spec.ts` usaba `keyboard.type("...ñ...")` que en Linux headless usa `insertText` sin disparar `keydown`, y un selector regex que coincidía con 2 nodos (strict mode violation). | Ninguno | Expuestos los secretos vía `env:` del job en `deploy-gcp.yml` (`if: env.*`) + `KeyboardEvent("keydown")` explícito para `ñ` ISO y selector exacto `"Sobre 1 sesiones registradas"` en `offline-sync.spec.ts` → **5/5 jobs de CI en verde** (GitHub Actions run `52994765478`). | ✅ Cerrado (`74e25e8`) |

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Baseline | Creación del registro centralizado estándar IEEE 1044 / SWEBOK con migración de `BUG-001` y `BUG-002` cerrados en Sprint 2.5. |
| `v1.1.0` | 2026-12-30 | Baseline | Apertura de `BUG-003` (geometría 15.0u de teclado) y `BUG-004` (alineación Board + contraste WCAG 2.1 AA). |
| `v1.1.1` | 2026-12-30 | Baseline | Cierre de `BUG-003` y `BUG-004` con test de regresión (`18/18` TDD), `estandar-ui-ux.md v1.0.0` y `vite build` (`444 ms`). |
| `v1.2.0` | 2026-12-30 | En progreso | Apertura de `BUG-005` (`Backspace` borraba rastro de error `CORRECTED`, falta `CPM`, desglose de errores y repaso dirigido). |
| `v1.2.1` | 2026-12-30 | Baseline | Cierre de `BUG-005` con `everErrored`, bloqueo de `Backspace` en `strict`, métricas `CPM`/errores, cápsula de repaso dirigido y test de regresión (`19/19` TDD). |
| `v1.2.2` | 2026-12-30 | Baseline | Registro y cierre de `BUG-006` (artefacto `skip-ink` en descendentes `j/g/p/q/y` y jerarquía visual Opción A en `styles.css` + `estandar-ui-ux.md v1.0.1`). |
| `v1.2.3` | 2026-12-30 | Baseline | Registro y cierre de `BUG-007` (delimitadores de código/JSON cambiados de `--cyan` a `--purple` para evitar confusión con `--green` en `styles.css`). |
| `v1.2.4` | 2026-12-30 | Baseline | Registro y cierre de `BUG-008` (etiquetas humanas `Num 0`..`Num -` para teclas `Numpad*` en `formatCodeDisplayLabel` + test TDD). |
| `v1.2.5` | 2026-12-30 | Baseline | Registro y cierre de `BUG-009` (orden pedagógico en `catalog-loader.ts` y selector de ejercicios en `Inicio` tras `"Probar gratis sin registro"`). |
| `v1.2.6` | 2026-12-30 | Baseline | Registro y cierre de `BUG-010` (`netWpm`/`cpm` inflados con `0%` precisión en `Modo Strict` + aviso visual `Shift` para mayúsculas + test TDD `29/29`). |
| `v1.2.7` | 2026-12-30 | Baseline | Registro y cierre de `BUG-011` (limpieza de `IndexedDB` al cerrar sesión por privacidad `NFR-08` + `nowrap` en `.track-pill`). |
| `v1.2.8` | 2026-12-31 | En progreso | Apertura de `BUG-012` (hidratación de `recent_sessions[]` desde PostgreSQL en Estadísticas, manejo automático de JWT `401` y pruebas de flujo DB/Auth). |
| `v1.2.9` | 2026-12-31 | Baseline | Cierre de `BUG-012` (`34e1e0d`) con `recent_sessions[]` en `api-go`, hidratación de `StatsView`/`HomeView`, manejo de `401` y suite `scripts/test-db-auth-flow.py` (`5/5` PASS). |
| `v1.2.10` | 2026-12-31 | Baseline | Registro y cierre de `BUG-013` (`06a884c`): estandarización de tablas de 7 columnas, enlaces y SHAs verificables en `docs/pm/` + validador de regresión `scripts/validate-pm-docs.py` (`0 errores`). |
| `v1.2.11` | 2026-12-31 | Baseline | Registro y cierre de `BUG-014` (`74e25e8`): corrección de `deploy-gcp.yml` (`env:` en `if:`) y `offline-sync.spec.ts` (`keydown` ISO `ñ` + selector estricto) con 5/5 jobs verdes en GitHub Actions (`52994765478`). |
