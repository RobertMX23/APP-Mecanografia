# Plan de Sprint 3.5 (Adicional) — Catálogo *Plug-and-Play* y Vistas de Producto (EdClub / 10FastFingers)

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.3.1`  
**Estado:** `Completado`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-31`  
**Plan Maestro:** [plan-desarrollo-sprints.md](./plan-desarrollo-sprints.md) *(sprint adicional entre Sprint 3 y Sprint 4 — no altera ni renumera `T-01`–`T-50`)*  
**Guía de Agentes:** [AGENTS.md](../../AGENTS.md) (`v1.2.0`)  
**Estándar UI/UX:** [estandar-ui-ux.md](../arquitectura/estandar-ui-ux.md) (`v1.0.8`)

---

## 1. Propósito y Posición en la Hoja de Ruta
Este sprint adicional se ubica **después de Sprint 3 (`T-25`–`T-32`)** y **antes del cierre MVP en Sprint 4 (`T-33`–`T-37`)**. Su objetivo es evolucionar `packages/content-packs` a un **Catálogo *Plug-and-Play* basado en archivos `.json`** descubiertos automáticamente por el runtime y construir el **Shell de Producto con 6 vistas funcionales** inspiradas en *EdClub* y *10FastFingers*, compatibles 1:1 con `services/api-go` y 100% *offline-first* sobre `IndexedDB`.

---

## 2. Tablero de Tareas del Sprint 3.5

| # | IDs Plan Maestro | Etiqueta | Bloque | Tareas concretas | Estado | Criterio de Aceptación (*Definition of Done*) |
| :-: | :---: | :--- | :--- | :--- | :---: | :--- |
| **3.5.1** | `CAT-01` *(post `T-27`)* | `[contract]` `[feat:core]` `[test]` | **Catálogo *Plug-and-Play* `.json`** | `contracts/schemas/capsule.schema.json`, `packages/content-packs/catalog/<track>/*.json` (**18 ejercicios = 3 progresivos × 6 tracks** en orden pedagógico `fundamentos` primero) y `catalog-loader.ts` + `catalog.test.ts`. | ✅ Hecho | Agregar/quitar un `.json` actualiza el catálogo sin tocar TS/JS; compatible 1:1 con `GET /v1/capsules` y `001_init.sql`. |
| **3.5.2** | `VIEW-01` · `VIEW-02` | `[feat:ui]` | **Inicio (Hub) y Práctica (`< 16 ms`)** | `HomeView.tsx` (tarjetas de Modos y Tracks con progreso), `SidebarNav.tsx`, `TopBar.tsx` y vista Práctica conectada a `CATALOG_CAPSULES` con guard de foco en inputs. | ✅ Hecho | Navegación sin recarga entre vistas preservando loop `< 16 ms` (`NFR-01`). |
| **3.5.3** | `VIEW-03` | `[feat:ui]` `[feat:core]` | **Biblioteca + *Custom Mode*** | `LibraryView.tsx` con buscador, filtros por track/dificultad/idioma y creador **`+ Texto personalizado`** (`buildCustomCapsule`). | ✅ Hecho | Permite practicar cualquier texto propio al instante 100% *offline-first*. |
| **3.5.4** | `VIEW-04` | `[feat:ui]` | **Estadísticas (Dashboard)** | `StatsView.tsx` con evolución WPM/CPM, precisión histórica, sesiones recientes y mapa acumulado de teclas débiles IKI (conectado a `IndexedDB` y `GET /v1/users/me/dashboard`). | ✅ Hecho | Historial consistente offline y tras login (`recent_sessions[]` desde PostgreSQL en `BUG-012`). |
| **3.5.5** | `VIEW-05` · `VIEW-06` | `[feat:ui]` `[docs]` | **Medallas y Competencia (Puente Fase 2/3)** | `RoadmapView.tsx` con vista puente para Medallas/Open Badges 3.0 (`T-42`–`T-44`), *Ghost Caret* (`T-41`) y Modo Arcade *WordTris/CodeTris* (`T-45`). | ✅ Hecho | Conteo local de sesiones elegibles y enlace limpio hacia Fase 2/3. |

---

## 3. Evidencia de Verificación y Cierre
* `npm run typecheck` → **0 errores** en los 4 workspaces.
* `npm test` (`vitest run`) → **6 archivos / 29 tests pasados** (incluyendo `catalog.test.ts` validando los 18 `.json` en orden pedagógico).
* `npm run build:web` (`vite build`) → **OK** (`JS: 23.82 kB gzip` al cierre inicial de Sprint 3.5).
* `.\.venv\Scripts\python.exe scripts/sync-architecture.py --check` → **OK**.
* **Commits de cierre en `origin/main`:** `e0ad2a1` (`CAT-01` + 6 vistas `VIEW-01`–`VIEW-06` + refactor SRP de `App.tsx`) y `b68f8a3` (expansión del catálogo a 18 ejercicios `.json`: 3 × 6 tracks).

---

## 4. Mapa de Referencia de Rutas (`VIEW-01` a `VIEW-06`)

| ID | Vista / Página | Ruta | Referencia UX | Estado / Fase |
| :-: | :--- | :---: | :--- | :---: |
| **`VIEW-01`** | **Inicio (Hub de Modos y Tracks)** | `/inicio` | EdClub "Inicio" + 10FastFingers | ✅ Hecho (MVP) |
| **`VIEW-02`** | **Práctica (Board + Teclado)** | `/practica` | Lección activa (`< 16 ms`) | ✅ Hecho (MVP) |
| **`VIEW-03`** | **Biblioteca + *Custom Mode*** | `/biblioteca` | EdClub "Biblioteca" + Text Practice | ✅ Hecho (MVP) |
| **`VIEW-04`** | **Estadísticas (Dashboard)** | `/estadisticas` | EdClub "Estadísticas" | ✅ Hecho (MVP) |
| **`VIEW-05`** | **Medallas y Certificación** | `/medallas` | EdClub "Medallas" + Open Badges 3.0 | ✅ Puente MVP → Fase 2 |
| **`VIEW-06`** | **Competencia / *Ghost* / Arcade** | `/arcade` | 10FastFingers "Competition" | ✅ Puente MVP → Fase 2/3 |

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Planificado / Backlog | Creación del Sprint 3.5 adicional: Catálogo *Plug-and-Play* `.json` (`CAT-01`) y mapa de 6 vistas (`VIEW-01`–`VIEW-06`) con columna de revisión post-Sprint 3, sin alterar `T-01`–`T-50`. |
| `v1.1.0` | 2026-12-30 | En progreso | Revisión de cobertura post-Sprint 3 completada; arranque de `CAT-01` y `VIEW-01`–`VIEW-06`. |
| `v1.2.0` | 2026-12-30 | Completado | Sprint 3.5 cerrado al 100%: `capsule.schema.json`, 11 ejercicios `.json` plug-and-play, 6 vistas con `SidebarNav`, refactor SRP de `App.tsx`, `24/24` tests TDD y `vite build` en verde. |
| `v1.2.1` | 2026-12-31 | Completado | Catálogo expandido a **18 ejercicios `.json` (3 progresivos × 6 tracks)** en orden pedagógico (`BUG-009` + `b68f8a3`), validado automáticamente en `catalog.test.ts` (`29/29` TDD). |
| `v1.3.0` | 2026-12-31 | Completado | Homologación V&V (`validate-pm-docs.py`): plantilla canónica de 7 columnas en Sec. 2, Sección 3 con commits SHA reales (`e0ad2a1`, `b68f8a3`) y referencias a `AGENTS.md v1.2.0` y `estandar-ui-ux.md v1.0.8`. |
| `v1.3.1` | 2027-01-02 | Completado | Sincronizado con `T-50` (`1f5318c`): catálogo Plug-and-Play ampliado de `18` → `21` archivos `.json` (+3 cápsulas bilingües `ES ↔ EN` en `catalog/noticias/`). |
