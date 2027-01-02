# APP-Mecanografia — Desktop Companion (`Tauri v2 + Rust/WASM`)

**Proyecto:** `APP-Mecanografia`  
**Versión:** `v2.0.0`  
**Estado:** `Baseline`  
**Autores:** `Roberto_Garcia / Equipo Arquitectura`  
**Última actualización:** `2027-01-01`  
**Referencias:** [ADR-0001](../../docs/arquitectura/adr/ADR-0001-typing-engine-local-first-hexagonal.md) · [sprint-07.md](../../docs/pm/sprint-07.md) (`T-48`)

---

## 1. Arquitectura de Reutilización (`0` Código Duplicado)
* **Frontend:** envuelve directamente el bundle de producción `apps/web/dist` (`SolidJS`, `< 47 kB` gzip) configurado en `src-tauri/tauri.conf.json`.
* **Core Hexagonal Nativo:** `src-tauri/Cargo.toml` importa como librería Rust (`rlib`) el mismo crate `packages/typing-engine-wasm` verificado al 100% en `T-47`, expuesto mediante `DesktopEngineBridge` (`Mutex<RustTypingSessionEngine>`).
* **Local-First Offline:** funciona 100% sin internet y sincroniza sesiones con `services/api-go` cuando detecta conexión.

## 2. Verificación en Docker (Sin instalar Rust en el Host)
```powershell
docker run --rm -v "${PWD}:/workspace" -w /workspace/apps/desktop-tauri/src-tauri app-mecanografia-rust-wasm cargo test
```

## 3. Empaquetado Nativo Multiplataforma (Windows / macOS / Linux)
En una máquina o runner CI con Tauri CLI (`cargo install tauri-cli`) y WebView nativo:
```powershell
npm run build:web
cd apps/desktop-tauri
npx tauri build -- --features tauri-runtime
```
Artefactos generados:
* **Windows:** `.exe` (NSIS) / `.msi`
* **macOS:** `.dmg`
* **Linux:** `.AppImage` / `.deb`

---

## Historial de Cambios

| Versión | Fecha | Estado | Resumen de cambios |
| :--- | :---: | :---: | :--- |
| `v2.0.0` | 2027-01-01 | Baseline | Creación del Desktop Companion Tauri v2 (`tauri.conf.json`, `DesktopEngineBridge` sobre `typing-engine-wasm` `rlib` y tests en Docker — `T-48`). |
