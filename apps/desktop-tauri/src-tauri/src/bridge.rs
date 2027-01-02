//! Thread-safe IPC bridge for the Tauri v2 Desktop Companion (ADR-0001 / T-48).
//! Reuses `typing_engine_wasm::engine::RustTypingSessionEngine` directly as a native Rust rlib
//! (zero duplicated typing logic between Web/WASM and Desktop).

use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use typing_engine_wasm::engine::RustTypingSessionEngine;
use typing_engine_wasm::types::{
    ContentCapsule, ErrorPolicy, InputResultDTO, KeyInputDTO, KeyboardProfile, SessionSummaryDTO,
    TypingSessionState,
};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DesktopHealthDTO {
    pub app: String,
    pub version: String,
    pub engine: String,
    pub offline_ready: bool,
}

pub struct DesktopEngineBridge {
    inner: Mutex<RustTypingSessionEngine>,
}

impl Default for DesktopEngineBridge {
    fn default() -> Self {
        Self::new()
    }
}

impl DesktopEngineBridge {
    pub fn new() -> Self {
        Self {
            inner: Mutex::new(RustTypingSessionEngine::new()),
        }
    }

    pub fn health(&self) -> DesktopHealthDTO {
        DesktopHealthDTO {
            app: "APP-Mecanografia Desktop Companion".to_string(),
            version: env!("CARGO_PKG_VERSION").to_string(),
            engine: "rust-hexagonal-core (rlib)".to_string(),
            offline_ready: true,
        }
    }

    pub fn load_session(
        &self,
        capsule: ContentCapsule,
        profile: KeyboardProfile,
        policy: ErrorPolicy,
        session_id: String,
    ) -> Result<TypingSessionState, String> {
        let mut guard = self
            .inner
            .lock()
            .map_err(|_| "engine mutex poisoned".to_string())?;
        Ok(guard.load_session(capsule, profile, policy, session_id))
    }

    pub fn process_key(&self, input: KeyInputDTO) -> Result<InputResultDTO, String> {
        let mut guard = self
            .inner
            .lock()
            .map_err(|_| "engine mutex poisoned".to_string())?;
        Ok(guard.process_key_input(input))
    }

    pub fn handle_backspace(
        &self,
        delete_word: bool,
        timestamp_ms: f64,
    ) -> Result<InputResultDTO, String> {
        let mut guard = self
            .inner
            .lock()
            .map_err(|_| "engine mutex poisoned".to_string())?;
        Ok(guard.handle_backspace(delete_word, timestamp_ms))
    }

    pub fn finalize_session(&self, fallback_now_ms: f64) -> Result<SessionSummaryDTO, String> {
        let mut guard = self
            .inner
            .lock()
            .map_err(|_| "engine mutex poisoned".to_string())?;
        Ok(guard.finalize_session(fallback_now_ms))
    }

    pub fn get_state(&self) -> Result<TypingSessionState, String> {
        let guard = self
            .inner
            .lock()
            .map_err(|_| "engine mutex poisoned".to_string())?;
        Ok(guard.get_state())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use typing_engine_wasm::types::{CharsetMode, PhysicalStandard, SessionStatus};

    #[test]
    fn test_desktop_bridge_runs_full_offline_session_with_shared_rust_core() {
        let bridge = DesktopEngineBridge::new();
        let health = bridge.health();
        assert!(health.offline_ready);
        assert_eq!(health.version, "2.0.0");

        let state = bridge
            .load_session(
                ContentCapsule {
                    capsule_id: "cap-desktop-1".to_string(),
                    track_type: "fundamentos".to_string(),
                    language: "es".to_string(),
                    charset_mode: CharsetMode::Unicode,
                    validate_newlines: false,
                    raw_text_nfc: "ñá".to_string(),
                },
                KeyboardProfile {
                    physical: PhysicalStandard::ISO,
                    layout_id: "es-LA-qwerty".to_string(),
                    charset_mode: CharsetMode::Unicode,
                },
                ErrorPolicy::Flow,
                "sess-desktop-1".to_string(),
            )
            .expect("load_session must succeed");
        assert_eq!(state.status, SessionStatus::Ready);
        assert_eq!(state.target_graphemes, vec!["ñ", "á"]);

        let r1 = bridge
            .process_key(KeyInputDTO {
                physical_code: "Semicolon".to_string(),
                key: "ñ".to_string(),
                is_composing: false,
                is_dead_key: false,
                is_paste: false,
                timestamp_ms: 1000.0,
                ctrl_key: false,
                alt_key: false,
            })
            .expect("key 1");
        assert_eq!(r1.next_caret_index, 1);

        let r2 = bridge
            .process_key(KeyInputDTO {
                physical_code: "KeyA".to_string(),
                key: "á".to_string(),
                is_composing: false,
                is_dead_key: false,
                is_paste: false,
                timestamp_ms: 1140.0,
                ctrl_key: false,
                alt_key: false,
            })
            .expect("key 2");
        assert_eq!(r2.status, SessionStatus::Completed);

        let summary = bridge
            .finalize_session(1140.0)
            .expect("finalize must succeed");
        assert_eq!(summary.avance_pct, 100.0);
        assert_eq!(summary.accuracy_pct, 100.0);
        assert!(summary.is_certifiable);
    }
}
