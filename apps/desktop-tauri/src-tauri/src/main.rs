//! Tauri v2 Desktop Companion entrypoint (ADR-0001 / T-48).
//! - Default build (`cargo test` / headless CI): compiles & tests `DesktopEngineBridge` with 0 OS GUI deps.
//! - Native desktop build (`--features tauri-runtime`): launches Tauri v2 window serving `apps/web/dist`.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod bridge;

use bridge::DesktopEngineBridge;

#[cfg(feature = "tauri-runtime")]
mod tauri_commands {
    use tauri::State;
    use typing_engine_wasm::types::{
        ContentCapsule, ErrorPolicy, InputResultDTO, KeyInputDTO, KeyboardProfile,
        SessionSummaryDTO, TypingSessionState,
    };

    use crate::bridge::{DesktopEngineBridge, DesktopHealthDTO};

    #[tauri::command]
    pub fn desktop_health(state: State<'_, DesktopEngineBridge>) -> DesktopHealthDTO {
        state.health()
    }

    #[tauri::command]
    pub fn engine_load_session(
        state: State<'_, DesktopEngineBridge>,
        capsule: ContentCapsule,
        profile: KeyboardProfile,
        policy: ErrorPolicy,
        session_id: String,
    ) -> Result<TypingSessionState, String> {
        state.load_session(capsule, profile, policy, session_id)
    }

    #[tauri::command]
    pub fn engine_process_key(
        state: State<'_, DesktopEngineBridge>,
        input: KeyInputDTO,
    ) -> Result<InputResultDTO, String> {
        state.process_key(input)
    }

    #[tauri::command]
    pub fn engine_handle_backspace(
        state: State<'_, DesktopEngineBridge>,
        delete_word: bool,
        timestamp_ms: f64,
    ) -> Result<InputResultDTO, String> {
        state.handle_backspace(delete_word, timestamp_ms)
    }

    #[tauri::command]
    pub fn engine_finalize_session(
        state: State<'_, DesktopEngineBridge>,
        fallback_now_ms: f64,
    ) -> Result<SessionSummaryDTO, String> {
        state.finalize_session(fallback_now_ms)
    }

    #[tauri::command]
    pub fn engine_get_state(
        state: State<'_, DesktopEngineBridge>,
    ) -> Result<TypingSessionState, String> {
        state.get_state()
    }
}

#[cfg(feature = "tauri-runtime")]
fn main() {
    tauri::Builder::default()
        .manage(DesktopEngineBridge::new())
        .invoke_handler(tauri::generate_handler![
            tauri_commands::desktop_health,
            tauri_commands::engine_load_session,
            tauri_commands::engine_process_key,
            tauri_commands::engine_handle_backspace,
            tauri_commands::engine_finalize_session,
            tauri_commands::engine_get_state,
        ])
        .run(tauri::generate_context!())
        .expect("error while running APP-Mecanografia Desktop Companion");
}

#[cfg(not(feature = "tauri-runtime"))]
fn main() {
    let bridge = DesktopEngineBridge::new();
    let health = bridge.health();
    println!(
        "{}",
        serde_json::to_string_pretty(&health).unwrap_or_else(|_| "{}".to_string())
    );
}
