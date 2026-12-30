# ADR-0002: Frontend con Reactividad Granular (TypeScript + SolidJS) y Canvas 2D para Arcade

* **Proyecto:** `APP-Mecanografia`
* **Status:** `Accepted`
* **Version:** `v1.0.1`
* **Authors:** `Roberto_Garcia / Equipo Arquitectura`
* **Date:** `2026-12-30`

## Context
El tablero de práctica (*Board*) renderiza cientos de caracteres simultáneamente junto con un *caret* animado, un *Ghost Caret*, un teclado visual interactivo y un HUD de métricas. En frameworks basados en Virtual DOM tradicional, un re-renderizado de árbol completo en cada pulsación (a 100+ WPM equivale a ~10 teclas/segundo) introduce *jank* y pérdida de frames.

## Requirements
* **Functional:** Soportar Landing *Try-before-Login* (Modo Guest), los 4 tracks del MVP (Progresivo/Poesía/Correos, Código C/C++/Lisp, AI-Era JSON/Scripts/Prompts), resaltado de sintaxis, movimiento fluido del *caret* (`translate3d`), teclado visual ANSI/ISO/JIS, HUD en vivo (`avancePct`, WPM, precisión, mapa de calor IKI) y Modo Arcade en Fase 3 (*WordTris / CodeTris*).
* **Non-Functional:** 60–120 FPS constantes (`NFR-01`: `< 16 ms` P99 por tecla), carga rápida en Cloud CDN (`NFR-02`: `LCP < 1.5 s`) y accesibilidad web estándar.
* **Constraints:** El frontend debe ser una SPA/PWA estática desplegable en Cloud Storage + Cloud CDN sin servidores SSR costosos en MVP.

## Considered Options
1. **React 19 + optimizaciones manuales (`memo`, refs directos al DOM):**
   * *Pros:* Ecosistema masivo y familiaridad amplia.
   * *Cons:* Para evitar lag por cada tecla se termina "peleando contra React" manipulando el DOM manualmente vía `refs`.
2. **Renderizado 100% en Canvas 2D / WebGL para toda la aplicación:**
   * *Pros:* Control absoluto de frames.
   * *Cons:* Pierde accesibilidad nativa, selección de texto, soporte IME del navegador y encarece el desarrollo de formularios, Landing Page y Dashboard.
3. **TypeScript + SolidJS (reactividad granular sin Virtual DOM) para la app/Board + Canvas 2D solo para el Modo Arcade:**
   * *Pros:* Muta únicamente el nodo DOM del carácter afectado (`O(1)`), mueve el caret con `transform: translate3d`, bundle diminuto y sintaxis JSX familiar.
   * *Cons:* Ecosistema de librerías de terceros más pequeño que React (mitigable porque el Board y el teclado visual son componentes propios).

## Decision
Adoptamos la **Opción 3**: **TypeScript + SolidJS** para `apps/web` (Landing *Try-before-Login*, Board, Teclado Visual, Dashboard) reservando **Canvas 2D / WebGL** exclusivamente para el Modo Arcade (*WordTris / CodeTris*) en Fase 3.

### Rationale
Alinea el modelo de renderizado con la naturaleza de la aplicación (mutaciones atómicas por carácter en cada pulsación) cumpliendo `NFR-01` y `NFR-02` sin sacrificar accesibilidad ni soporte nativo de composición IME del navegador.

## Consequences
* **Positive:** Frames consistentes de `2–6 ms`, bundle ligero en Cloud CDN y código limpio sin trucos de `useMemo`/`useCallback`.
* **Negative / Trade-offs:** Menor cantidad de librerías UI prearmadas; se construirán componentes ligeros propios para el Board y el teclado visual.

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Accepted | Decisión inicial de TypeScript + SolidJS y Canvas 2D para Modo Arcade. |
| `v1.0.1` | 2026-12-30 | Accepted | Sincronizado con Landing *Try-before-Login*, 4 tracks MVP, `avancePct`, `NFR-01` y `NFR-02`. |
