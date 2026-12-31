# Plan de Sprint 3.5 (Adicional) — Catálogo *Plug-and-Play* y Vistas de Producto (EdClub / 10FastFingers)

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.2.1`  
**Estado:** `Completado`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-31`  
**Plan Maestro:** [plan-desarrollo-sprints.md](./plan-desarrollo-sprints.md) *(no altera ni renumera las 50 tareas `T-01`–`T-50`)*  
**Guía de Agentes:** [AGENTS.md](../../AGENTS.md) (`v1.1.1`)  
**Estándar UI/UX:** [estandar-ui-ux.md](../arquitectura/estandar-ui-ux.md) (`v1.0.3`)

---

## 1. Propósito y Posición en la Hoja de Ruta
Este sprint adicional se ubica **después de Sprint 3 (`T-25`–`T-32`)** y **antes del cierre MVP en Sprint 4 (`T-33`–`T-37`)**.  
Su objetivo es:
1. Evolucionar `packages/content-packs` (nacido en Sprint 2 `T-15`–`T-16`) a un **Catálogo *Plug-and-Play* basado en archivos `.json`** descubiertos automáticamente por el runtime, validados contra JSON Schema y compatibles 1:1 con `GET /v1/capsules` (Sprint 3).
2. Construir el **Shell de Producto con navegación lateral/superior** y las **6 vistas funcionales** inspiradas en *EdClub* y *10FastFingers*, ya conectadas a `GET /v1/capsules` y `GET /v1/users/me/dashboard` (con fallback 100% *offline-first* a `IndexedDB`).
3. Al cerrar Sprint 3, auditar la columna **"Revisión de Cobertura (Post-Sprint 3)"** para validar qué ya quedó resuelto por el backend/adaptadores y qué falta implementar en UI.

---

## 2. Catálogo *Plug-and-Play* de Ejercicios (`CAT-01`)

| ID | Etiqueta | Alcance Técnico | Archivos a Crear / Editar | Revisión de Cobertura (Post-Sprint 3) | Estado |
| :-: | :--- | :--- | :--- | :--- | :---: |
| **`CAT-01`** | `[contract]` `[feat:core]` `[test]` | **Catálogo declarativo por archivos `.json`:** Agregar o quitar un archivo `.json` en `packages/content-packs/catalog/<track>/` actualiza automáticamente el catálogo en runtime (vía `import.meta.glob` / `ContentCatalogPort`), con validación estricta de esquema NFC/ASCII. | **Crear:** `contracts/schemas/capsule.schema.json`, `packages/content-packs/catalog/{fundamentos,positivo,poesia,correo,codigo,ai_agents}/*.json`, `packages/content-packs/src/catalog-loader.ts` + tests TDD. | ✅ Compatible 1:1 con `GET /v1/capsules` (`T-27`) y `001_init.sql` (**18 archivos `.json` = 3 × 6 tracks** en orden pedagógico `fundamentos` primero). | ✅ Hecho |

---

## 3. Mapa de 6 Vistas / Páginas de Producto (`VIEW-01` a `VIEW-06`)

| ID | Vista / Página | Ruta | Referencia UX (EdClub / 10FastFingers) | Alcance Funcional | Revisión de Cobertura (Post-Sprint 3) | Fase / Estado |
| :-: | :--- | :---: | :--- | :--- | :--- | :---: |
| **`VIEW-01`** | **Inicio (Hub de Modos y Tracks)** | `/inicio` | **EdClub "Inicio"** + **10FastFingers** | Tarjetas visuales por Track con barra de progreso + tarjetas de Modos (*Test 60 s*, *Texto personalizado*, *Repaso inteligente*, *Código*, *AI*, *Certificación*). | ✅ Implementado en `HomeView.tsx` sobre `CATALOG_CAPSULES` + `IndexedDB`. | ✅ Hecho |
| **`VIEW-02`** | **Práctica (Board + Teclado)** | `/practica` | Lección activa | Tablero `< 16 ms`, HUD (`WPM`, `CPM`, `Precisión`, `IKI Promedio`), teclado `15.0u`, Mapa de Calor IKI y Resumen (`UX-05`). | ✅ Conectado a `CATALOG_CAPSULES` + `SidebarNav` + guard de foco en inputs. | ✅ Hecho |
| **`VIEW-03`** | **Biblioteca + *Custom Mode*** | `/biblioteca` | **EdClub "Biblioteca"** + **10FastFingers "Text Practice / Custom Mode"** | Explorador filtrable de todos los `.json` del catálogo (`CAT-01`) y Cloud (`GET /v1/capsules`), buscador, filtros por dificultad/idioma y creador **`+ Texto personalizado`** (pegar texto propio o elegir duración 30 s / 60 s). | ✅ Implementado en `LibraryView.tsx` + `buildCustomCapsule`. | ✅ Hecho |
| **`VIEW-04`** | **Estadísticas (Dashboard)** | `/estadisticas` | **EdClub "Estadísticas"** | Tiempo practicado hoy/semana (metas configurables), gráfica de evolución WPM/CPM, precisión histórica, **cobertura del teclado** y mapa acumulado de teclas débiles IKI. | ✅ Implementado en `StatsView.tsx` sobre `IndexedDB` (listo para `GET /v1/users/me/dashboard`). | ✅ Hecho |
| **`VIEW-05`** | **Medallas y Certificación** | `/medallas` | **EdClub "Medallas"** + LinkedIn Open Badges 3.0 | Vista en MVP con estado "Próximamente (V1.1)" / logros locales; en **Fase 2 (`T-42`–`T-44`)** se conecta a `POST /v1/certifications/challenges`, `/verify` y firma Ed25519 (`ADR-0005`). | ✅ Implementado placeholder + conteo local de sesiones elegibles en `RoadmapView.tsx`. | ✅ MVP listo → Fase 2 |
| **`VIEW-06`** | **Competencia / *Ghost* / Arcade** | `/arcade` | **10FastFingers "Competition"** | Vista puente hacia *Ghost Caret* asíncrono (**Fase 2 `T-41`**) y Modo Arcade *WordTris / CodeTris* Canvas 2D (**Fase 3 `T-45`**). | ✅ Implementado puente en `RoadmapView.tsx`. | ✅ MVP listo → Fase 2/3 |

---

## 4. Criterios de Aceptación (Definition of Done de Sprint 3.5)
* [x] Agregar un archivo `.json` nuevo en `packages/content-packs/catalog/<track>/` hace que aparezca automáticamente en **Biblioteca** sin modificar código TS/JS (`catalog.test.ts` en verde).
* [x] Navegación fluida sin recarga entre **Inicio**, **Práctica**, **Biblioteca**, **Estadísticas**, **Medallas** y **Competencia** manteniendo el loop de escritura en `< 16 ms` (`NFR-01`).
* [x] Todas las vistas MVP funcionan 100% *offline-first* (sobre `IndexedDB`) y listas para sincronizar con `services/api-go`.
* [x] Refactor limpio de `apps/web/src/App.tsx` (SRP: `SidebarNav.tsx`, `TopBar.tsx`, `views/*` y `buildErrorDrillCapsule` en `content-packs`).
* [x] `npm run typecheck`, `npm test` (`24/24`), `npm run build:web` (`23.82 kB gzip`) y `sync-architecture.py --check` en verde.

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Planificado / Backlog | Creación del Sprint 3.5 adicional: Catálogo *Plug-and-Play* `.json` (`CAT-01`) y mapa de 6 vistas (`VIEW-01`–`VIEW-06`) con columna de revisión post-Sprint 3, sin alterar `T-01`–`T-50`. |
| `v1.1.0` | 2026-12-30 | En progreso | Revisión de cobertura post-Sprint 3 completada; arranque de `CAT-01` y `VIEW-01`–`VIEW-06`. |
| `v1.2.0` | 2026-12-30 | Completado | Sprint 3.5 cerrado al 100%: `capsule.schema.json`, 11 ejercicios `.json` plug-and-play, 6 vistas con `SidebarNav`, refactor SRP de `App.tsx`, `24/24` tests TDD y `vite build` en verde. |
| `v1.2.1` | 2026-12-31 | Completado | Catálogo expandido a **18 ejercicios `.json` (3 progresivos × 6 tracks)** en orden pedagógico (`BUG-009` + `b68f8a3`), validado automáticamente en `catalog.test.ts` (`29/29` TDD). |
