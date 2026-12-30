# Glosario e Inventario de Vocabulario Técnico

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.0.1`  
**Estado:** `Baseline`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-30`  
**Propósito:** Referencia unificada de siglas, estándares internacionales y términos propios utilizados en la documentación, diagramas, ADRs y código de `APP-Mecanografia`.

---

## 1. Arquitectura e Ingeniería de Software

| Término / Sigla | Significado | ¿Es estándar? | Uso en `APP-Mecanografia` |
| :--- | :--- | :---: | :--- |
| **ADR** | *Architecture Decision Record* | Estándar global / Google Cloud | Archivos `ADR-0001` a `ADR-0006` con contexto, opciones y decisión inmutable. |
| **NFR** | *Non-Functional Requirement* (Requisito No Funcional) | Estándar SWEBOK / ISO 25010 / Google Cloud | Límites de latencia (`< 16 ms`), disponibilidad, seguridad y costo (`nfrs-slos.md`). |
| **SWEBOK** | *Software Engineering Body of Knowledge* (IEEE) | Estándar IEEE | Marco de referencia para requisitos, diseño, pruebas, SCM y calidad. |
| **C4 Model** | *Context (L1), Containers (L2), Components (L3), Code (L4)* | Estándar industria | Estructura de los diagramas `#0`, `#6` y `#10`. |
| **4+1 Views** | Modelo de vistas arquitectónicas de Kruchten | Estándar arquitectura | Asegura cubrir Escenarios, Procesos, Lógica, Datos y Despliegue. |
| **Contract-First** | Diseñar contratos/interfaces antes de programar | Estándar APIs / Microservicios | Carpeta `contracts/` (`OpenAPI`, `JSON Schema`, `SQL`) e inventario canónico. |
| **Arquitectura Hexagonal** | Puertos y Adaptadores (*Ports & Adapters*) | Estándar industria | Mantiene `typing-engine` con 0 dependencias del DOM. |
| **DTO** | *Data Transfer Object* | Estándar industria | Objetos planos (`KeyInputDTO`, `InputResultDTO`) entre UI y núcleo. |
| **FSM** | *Finite State Machine* (Máquina de Estados Finitos) | Estándar CS | Estados de sesión (`IDLE → READY → TYPING ⇄ COMPOSING → COMPLETED`). |
| **ERD** | *Entity-Relationship Diagram* | Estándar bases de datos | Diagrama `#9` con las 8 entidades en Cloud SQL, BigQuery e IndexedDB. |
| **TDD** | *Test-Driven Development* | Estándar ingeniería | Pruebas unitarias primero para los 9 casos borde del `typing-engine`. |
| **SemVer** | *Semantic Versioning* (`MAJOR.MINOR.PATCH`) | Estándar industria | Versionado `v1.0.0`, `v1.4.0` en todos los documentos y diagramas. |
| **Living Documentation** | Documentación generada y sincronizada desde el código fuente | Estándar ingeniería moderna | `scripts/sync-architecture.py` regenera el ERD desde `001_init.sql` y valida en CI. |
| **ELK** | *Eclipse Layout Kernel* (motor de layout ortogonal) | Estándar visualización / Mermaid | Layout ortogonal a 90° estándar en los diagramas `flowchart`. |

---

## 2. DevOps, Git, SRE y Google Cloud (GCP)

| Término / Sigla | Significado | ¿Es estándar? | Uso en `APP-Mecanografia` |
| :--- | :--- | :---: | :--- |
| **PR** | *Pull Request* | Estándar Git/GitHub | Revisión de cambios y disparo de Quality Gates antes de fusionar a `main`. |
| **CI/CD** | *Continuous Integration / Continuous Delivery* | Estándar DevOps | Pipeline en `.github/workflows/ci.yml` y Cloud Build (`#11`). |
| **IaC** | *Infrastructure as Code* | Estándar Cloud | Infraestructura GCP definida en `infra/gcp/` con Terraform. |
| **SLI / SLO / SLA** | *Service Level Indicator / Objective / Agreement* | Estándar Google SRE | Métrica medida (SLI) → meta SMART (SLO) → contrato comercial (SLA). |
| **Error Budget** | Presupuesto de error (`100% - SLO`) | Estándar Google SRE | Regula cuándo priorizar estabilidad sobre nuevas features. |
| **RPO / RTO** | *Recovery Point / Recovery Time Objective* | Estándar resiliencia | Límite de pérdida de datos (`< 15 min`) y tiempo de recuperación (`< 1 h`). |
| **P95 / P99** | Percentil 95 / 99 de latencia | Estándar rendimiento/SRE | Garantizar que el 99% de las pulsaciones tarden `< 16 ms`. |
| **Canary** | Despliegue gradual (ej. 10% → 100% tráfico) | Estándar DevOps / Cloud Run | Validar producción con riesgo controlado y rollback automático. |
| **Polistack** *(Polyglot)* | Usar el lenguaje/motor óptimo por cada capa | Estándar arquitectura moderna | TypeScript/SolidJS + Rust/WASM + Go + Python + PostgreSQL/BigQuery. |
| **Local-First / Offline-First** | Ejecutar y persistir localmente primero, sincronizar después | Estándar web moderno | El Board funciona sin internet usando `IndexedDB` y sincroniza en segundo plano. |

---

## 3. Seguridad, Identidad y Certificación

| Término / Sigla | Significado | ¿Es estándar? | Uso en `APP-Mecanografia` |
| :--- | :--- | :---: | :--- |
| **STRIDE** | *Spoofing, Tampering, Repudiation, Info Disclosure, DoS, Elevation* | Estándar seguridad (Microsoft) | Matriz de amenazas y defensas en `#12`. |
| **WAF** | *Web Application Firewall* | Estándar seguridad web | Protección en el borde con **Cloud Armor**. |
| **OAuth / JWT** | Autenticación federada / *JSON Web Token* | Estándar IETF (RFC 7519) | Login con Google/GitHub vía GCP Identity Platform. |
| **RBAC** | *Role-Based Access Control* | Estándar seguridad | Control de permisos para paneles B2B en Fase 4. |
| **PII** | *Personally Identifiable Information* | Estándar privacidad | Dato sensible (email) excluido de URLs públicas de verificación. |
| **Ed25519** | Algoritmo de firma criptográfica de curva elíptica | Estándar criptográfico (RFC 8032) | Firma inalterable de credenciales almacenada en GCP Secret Manager. |
| **Open Badges 3.0** | Estándar abierto de credenciales digitales verificables (1EdTech / W3C) | Estándar internacional | Formato oficial de constancias publicables en **LinkedIn**. |

---

## 4. Web, Rendimiento y Dominio de Mecanografía / Teclados

| Término / Sigla | Significado | ¿Es estándar? | Uso en `APP-Mecanografia` |
| :--- | :--- | :---: | :--- |
| **DOM / Virtual DOM** | *Document Object Model* | Estándar W3C | Evitamos Virtual DOM diffing usando SolidJS para mutar solo el carácter activo. |
| **SPA / PWA / WASM** | *Single Page App / Progressive Web App / WebAssembly* | Estándar W3C | `apps/web` como SPA/PWA y futura compilación del core en Rust/WASM. |
| **FPS / LCP / TTFB** | *Frames Per Second / Largest Contentful Paint / Time to First Byte* | Estándar Web / Google Vitals | Métricas de fluidez (60–120 FPS) y carga rápida en Cloud CDN. |
| **ANSI / ISO / JIS** | Estándares físicos de teclado (EE.UU., Europa/LATAM, Japón) | Estándar hardware internacional | Geometría física del teclado virtual y tecla extra `IntlBackslash`. |
| **ASCII / Unicode (UTF-8)** | Estándares de codificación de caracteres | Estándar internacional | Modo ASCII (32–126) para código/JSON y UTF-8 para idiomas. |
| **NFC / NFD** | *Normalization Form Composed / Decomposed* (Unicode) | Estándar Unicode | Normalizar acentos (`á`, `ñ`) para evitar falsos errores entre Windows/macOS. |
| **Grapheme Cluster** | Carácter visual percibido por el humano | Estándar Unicode | Segmentación correcta del texto objetivo en `targetGraphemes[]`. |
| **Dead Key / IME** | Tecla muerta (acentos) / *Input Method Editor* | Estándar OS / W3C | Estado `COMPOSING` para no marcar error antes de completar un acento. |
| **WPM / PPM / CPM** | Palabras (*Words*) / Caracteres por minuto | Estándar mecanografía | Métricas de velocidad bruta y neta. |
| **IKI** | *Inter-Key Interval* (ms entre dos pulsaciones) | Estándar académico / biometría | Base para detectar teclas lentas, grabar *Ghost* y auditoría antifraude. |
| **N-grama / Bigrama** | Secuencia de *n* (o 2) caracteres consecutivos | Estándar lingüística / NLP | Entrenamiento adaptativo sobre transiciones lentas (`qu`, `{}`, `ñ+a`). |
| **SRS** | *Super Rotation System* (Tetris Guideline) | Estándar Tetris | Referencia mecánica para el futuro modo arcade *WordTris / CodeTris*. |

---

## 5. Producto y Estrategia

| Término / Sigla | Significado | ¿Es estándar? | Uso en `APP-Mecanografia` |
| :--- | :--- | :---: | :--- |
| **MVP** | *Minimum Viable Product* | Estándar producto | Alcance de Fase 1 (Sprints 1–4). |
| **Océano Azul / Rojo** | Estrategia de mercado sin competencia vs. saturado | Estándar estrategia (Kim & Mauborgne) | Priorización de los 11 Océanos Azules con semáforo. |
| **Growth Loop / Try-before-Login / Aha! Moment** | Bucle de crecimiento orgánico / Probar antes de registrarse | Estándar *Product-Led Growth* (PLG) | Landing interactiva → Resumen inmediato → Login → Badge LinkedIn. |
| **Guest Merge / WordTris / CodeTris** | Fusión de invitado / Modos arcade de palabras o código | **Propio del proyecto** | Nombres internos de funcionalidades específicas de `APP-Mecanografia`. |

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Baseline | Inventario inicial de vocabulario técnico, estándares internacionales y términos propios del proyecto. |
| `v1.0.1` | 2026-12-30 | Baseline | Agregados términos `Living Documentation` y `ELK` (layout ortogonal). |
