# Plan de Sprint 5 (Fase 2 — V1.1) — Event-Driven Pub/Sub, `analytics-py`, Curador Diario y *Ghost Caret*

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.0.0`  
**Estado:** `Planificado`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-31`  
**Plan Maestro:** [plan-desarrollo-sprints.md](./plan-desarrollo-sprints.md) (`T-38`–`T-41`)  
**Guía de Agentes:** [AGENTS.md](../../AGENTS.md) (`v1.2.0`)  
**Fase:** Fase 2 (V1.1 — 🟡 Sprints 5–6: Analítica Python, Curador Diario y *GhostTrack*; Sprint 6 cubrirá `T-42`–`T-44` Certificación Ed25519)  
**Duración estimada:** `3 – 4 semanas`

---

## 1. Objetivo del Sprint
Activar la capa **Event-Driven / OLAP (`ADR-0003`, `ADR-0004`)** sin afectar el presupuesto `< 16 ms` del cliente (`NFR-01`):
1. Conectar `TelemetryPublisherPort` en `services/api-go` hacia **Cloud Pub/Sub → BigQuery** (con emulador/adaptador local en Docker Compose).
2. Crear **`services/analytics-py`** (Cloud Run Jobs) para calcular `weak_key_profiles` (bigramas lentos/con error) y ejecutar el **curador diario de noticias** (cápsulas 40–70 palabras NFC/ASCII hacia Cloud CDN).
3. Implementar **`GhostTrack`** (`GET /v1/ghosts/{capsuleId}`) y el **Ghost Caret** asíncrono en `apps/web` manteniendo `P99 < 16 ms`.

---

## 2. Tablero de Tareas del Sprint 5

| # | IDs Plan Maestro | Etiqueta | Bloque | Tareas concretas | Estado | Criterio de Aceptación (*Definition of Done*) |
| :-: | :---: | :--- | :--- | :--- | :---: | :--- |
| **5.1** | `T-38` | `[feat:core]` `[test]` | **Event-Driven `TelemetryPublisherPort` (Pub/Sub → BigQuery)** | Activar adaptador Pub/Sub en `services/api-go` (con fallback/emulador local en `docker-compose.yml`), esquema de evento `keystroke_events` sin PII (`NFR-08`) y tests Go (`go test -race`). | ⚪ Pendiente | Publicación asíncrona no bloquea `POST /v1/sessions` (`< 50 ms`) y `go test -race` en verde. |
| **5.2** | `T-39` | `[scaffold/chore]` `[feat:core]` `[test]` | **Scaffold `services/analytics-py` + `weak_key_profiles`** | Estructura Python aislada (`.venv` + `Dockerfile` Cloud Run Job), pipeline de lectura de eventos IKI y cálculo de `weak_key_profiles` (top bigramas lentos/con error) escribiendo a PostgreSQL/BigQuery + `pytest`. | ⚪ Pendiente | `pytest` en verde, `0` dependencias globales y perfil `weak_key_profiles` visible en `GET /v1/users/me/dashboard`. |
| **5.3** | `T-40` | `[feat:core]` `[test]` | **Curador Diario de Noticias (40–70 palabras)** | Módulo curador en `services/analytics-py` que genera cápsulas limpias normalizadas a Unicode NFC / ASCII (`capsule.schema.json`), publicables a Cloud Storage/CDN y consumibles por `GET /v1/capsules`. | ⚪ Pendiente | Cápsulas curadas pasan validación `capsule.schema.json`, longitud 40–70 palabras y tests NFC/ASCII en verde. |
| **5.4** | `T-41` | `[feat:core]` `[feat:ui]` `[test]` | **`GhostTrack` + *Ghost Caret* (`< 16 ms`)** | Endpoint `GET /v1/ghosts/{capsuleId}` en `api-go`, grabación/serialización ligera de timeline en `typing-engine` y renderizado de 2.º caret (`translate3d`) en `TypingBoard.tsx` + test E2E Playwright (`NFR-01`). | ⚪ Pendiente | *Ghost Caret* fluido en `localhost:3000` sin degradar `P99 < 16 ms` y CI 5/5 en verde. |

---

## 3. Evidencia de Verificación y Cierre
* *(Pendiente de ejecución — al cerrar Sprint 5 se registrarán aquí los resultados de `go test -race`, `pytest`, `npm test`, Playwright E2E, `validate-pm-docs.py` y los **Commits de cierre** verificables en Git).*

---

## 4. Guía de Comandos Antigravity Recomendados por Tarea (Fase 2)

> **Uso:** escribe el comando al inicio de tu mensaje en el chat para activar el modo óptimo de ejecución según la disciplina de cada tarea.

| ID | Bloque / Tarea | Disciplina principal | Comando recomendado | Por qué maximiza el desempeño |
| :-: | :--- | :--- | :---: | :--- |
| **`T-38`** | Adaptador Pub/Sub → BigQuery (`api-go`) | Backend + Data Pipeline | **`/plan`** | Cruza Go, contrato de eventos y emulador local; alinear pasos antes de codificar evita rehacer interfaces. |
| **`T-39`** | Scaffold `services/analytics-py` + `weak_key_profiles` | Data Pipeline + ML | **`/grill-me`** → **`/plan`** | Nuevo servicio Python; 3 preguntas rápidas fijan el algoritmo de bigramas y contrato OLAP→OLTP. |
| **`T-40`** | Curador diario de noticias (40–70 palabras) | Data Pipeline + Contenido | **`/plan`** *(+ `/schedule` opcional)* | Define fuentes, normalización NFC/ASCII y pruebas antes de programar ejecución diaria. |
| **`T-41`** | `GhostTrack` + *Ghost Caret* (`< 16 ms`) | Frontend + UX/UI | **`/boost`** + **`/browser`** | Pensamiento profundo para animar 2 carets sin violar `NFR-01` (`< 16 ms`) + verificación visual real. |
| **`T-42`** *(Sprint 6)* | `POST /v1/certifications/challenges` (`409 Conflict`) | Database + Cybersecurity | **`/boost`** | Concurrencia ACID, prevención de *replay attacks* y verificación con `go test -race`. |
| **`T-43`** *(Sprint 6)* | `POST /v1/certifications/verify` (IKI + **Ed25519**) | Cybersecurity + Backend | **`/grill-me`** + **`/boost`** | Máxima criticidad criptográfica (`ADR-0005`): formato Open Badges 3.0, llaves y umbral IKI. |
| **`T-44`** *(Sprint 6)* | UI Certificación + LinkedIn + auditoría batch IKI | Frontend + Backend + ML | **`/teamwork`** + **`/browser`** | Paraleliza los 3 servicios (`web`, `api-go`, `analytics-py`) con validación E2E visual. |
| **Cierre** | Cierre de Sprint + V&V PM + Drift | Gobierno / SRE | **`/compact`** + **`/learn`** | Libera ventana de contexto al cerrar el sprint y persiste reglas nuevas aprendidas. |

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-31 | Planificado | Apertura del Plan Operativo del Sprint 5 (`T-38`–`T-41`, Fase 2 — V1.1) bajo plantilla canónica de 7 columnas (`AGENTS.md v1.2.0`) e incorporación de la Sección 4: Guía de Comandos Antigravity por tarea. |
