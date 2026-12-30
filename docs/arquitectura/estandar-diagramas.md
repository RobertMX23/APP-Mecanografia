# Estándar Visual y de Formato para Diagramas de Arquitectura

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v1.0.1`  
**Estado:** `Baseline`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2026-12-30`  
**Propósito:** Garantizar consistencia visual, legibilidad sin recorte de texto y enrutamiento ortogonal en todos los diagramas Mermaid del repositorio (tanto en el visor local `localhost:8080/docs/viewer/` como en GitHub y previsualizadores de IDE).

---

## 1. Reglas de Layout y Enrutamiento
1. **Motor estándar para `flowchart`:** **ELK (`layout: elk`)** con enrutamiento **ortogonal / lineal** (`curve: linear`), evitando líneas curvas cruzadas.
2. **Directiva estándar obligatoria** en la primera línea de todo bloque `flowchart`:
   ```text
   %%{init: {'layout': 'elk', 'flowchart': {'curve': 'linear', 'nodeSpacing': 40, 'rankSpacing': 55}}}%%
   ```
3. **Renderizado de texto sin recorte:** El visor local usa `htmlLabels: false` (SVG `<text>` nativo) y `padding: 16` para impedir que los nodos trunquen texto.
4. **Regla de densidad de cajas:** Máximo **3–4 líneas** por nodo y ~**38 caracteres** por línea; usar `\n` explícito y entrecomillar siempre etiquetas con paréntesis, corchetes o símbolos (`id["Título\n(Detalle)"]`).

---

## 2. Paleta Semántica Oficial (Dark & Light)

| Rol arquitectónico | Color de borde (Dark) | Fondo de nodo (Dark) | Color de borde (Light) | Uso |
| :--- | :---: | :---: | :---: | :--- |
| **Primario / Cliente UI** | `#58a6ff` | `#161b22` | `#0969da` | Landing, Board, Caret, Teclado Visual |
| **Núcleo Hexagonal / Dominio** | `#a371f7` | `#1c1433` | `#8250df` | `typing-engine`, `keyboard-layouts`, Puertos |
| **Servicios Polistack (Cloud Run)** | `#3fb950` | `#0f2918` | `#1a7f37` | `api-go`, `analytics-py`, Workers |
| **Datos / Persistencia** | `#39c5cf` | `#0d262b` | `#0e7490` | IndexedDB, Cloud SQL, Redis, BigQuery, CDN |
| **Seguridad / Edge / Antifraude** | `#d29922` / `#f85149` | `#241a0d` | `#9a6700` / `#cf222e` | Cloud Armor, Identity Platform, STRIDE, Ed25519 |
| **Subgrafos (Contenedores)** | `#30363d` | `rgba(22, 27, 34, 0.55)` | `#d0d7de` | Capas y fases sin bloques grises opacos |

---

## 3. Tipografía y Espaciado Estándar
* **Familia tipográfica:** `Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`
* **Tamaño de texto en nodos:** `13px`
* **Tamaño de títulos de subgrafo:** `14px` (negrita)
* **Espaciado mínimo:** `nodeSpacing: 40`, `rankSpacing: 55`, `padding: 16`

---

## 4. Metadatos Obligatorios en Cada Documento de Diagramas
Todo archivo `.md` en `docs/arquitectura/diagramas/` debe iniciar con:
* `**Proyecto:**` `APP-Mecanografia`
* `**Versión:**` SemVer (`v1.0.0`)
* `**Estado:**` `Draft | Baseline | En revisión | Implementado`
* `**Autores:**` `Roberto_Garcia / Equipo Arquitectura`
* `**Última actualización:**` `YYYY-MM-DD`
* `**Categoría:**` una de las **6 categorías estándar** del menú desplegable del visor (`1. Contexto y Escenarios`, `2. Aplicación y Runtime`, `3. Flujos Operativos y Procesos`, `4. Arquitectura de Datos`, `5. Infraestructura Cloud y CI/CD`, `6. Seguridad y Gobierno`).
* Bloques sincronizados desde código (*Living Documentation*) delimitados con `<!-- AUTO-GENERATED:<ID>:START/END -->` (ver `scripts/sync-architecture.py`).
* Sección final `## Historial de Cambios`.

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v1.0.0` | 2026-12-30 | Baseline | Definición oficial del estándar visual: layout ELK ortogonal, paleta semántica, tipografía `13px` y regla anti-recorte. |
| `v1.0.1` | 2026-12-30 | Baseline | Agregado metadato `Categoría` (6 grupos desplegables del visor) y marcadores `AUTO-GENERATED` de *Living Documentation*. |
