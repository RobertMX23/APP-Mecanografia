//! WebAssembly (wasm-bindgen) entrypoint for packages/typing-engine-wasm (ADR-0001 / T-46).
//! Exposes JSON-serialized DTO methods matching SessionControllerPort.

pub mod engine;
pub mod types;

use wasm_bindgen::prelude::*;

use crate::engine::RustTypingSessionEngine;
use crate::types::{ContentCapsule, ErrorPolicy, KeyInputDTO, KeyboardProfile};

#[wasm_bindgen]
pub struct WasmTypingSessionEngine {
    inner: RustTypingSessionEngine,
}

#[wasm_bindgen]
impl WasmTypingSessionEngine {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self {
            inner: RustTypingSessionEngine::new(),
        }
    }

    pub fn load_session_json(
        &mut self,
        capsule_json: &str,
        profile_json: &str,
        policy_json: &str,
        session_id: &str,
    ) -> Result<String, JsValue> {
        let capsule: ContentCapsule = serde_json::from_str(capsule_json)
            .map_err(|e| JsValue::from_str(&format!("invalid capsule_json: {e}")))?;
        let profile: KeyboardProfile = serde_json::from_str(profile_json)
            .map_err(|e| JsValue::from_str(&format!("invalid profile_json: {e}")))?;
        let policy: ErrorPolicy = serde_json::from_str(policy_json)
            .map_err(|e| JsValue::from_str(&format!("invalid policy_json: {e}")))?;

        let state = self
            .inner
            .load_session(capsule, profile, policy, session_id.to_string());
        serde_json::to_string(&state)
            .map_err(|e| JsValue::from_str(&format!("serialize state error: {e}")))
    }

    pub fn process_key_input_json(&mut self, input_json: &str) -> Result<String, JsValue> {
        let input: KeyInputDTO = serde_json::from_str(input_json)
            .map_err(|e| JsValue::from_str(&format!("invalid input_json: {e}")))?;
        let res = self.inner.process_key_input(input);
        serde_json::to_string(&res)
            .map_err(|e| JsValue::from_str(&format!("serialize result error: {e}")))
    }

    pub fn handle_backspace_json(
        &mut self,
        delete_word: bool,
        timestamp_ms: f64,
    ) -> Result<String, JsValue> {
        let res = self.inner.handle_backspace(delete_word, timestamp_ms);
        serde_json::to_string(&res)
            .map_err(|e| JsValue::from_str(&format!("serialize backspace error: {e}")))
    }

    pub fn pause(&mut self) {
        self.inner.pause();
    }

    pub fn resume(&mut self) {
        self.inner.resume();
    }

    pub fn finalize_session_json(&mut self, fallback_now_ms: f64) -> Result<String, JsValue> {
        let summary = self.inner.finalize_session(fallback_now_ms);
        serde_json::to_string(&summary)
            .map_err(|e| JsValue::from_str(&format!("serialize summary error: {e}")))
    }

    pub fn get_state_json(&self) -> Result<String, JsValue> {
        let state = self.inner.get_state();
        serde_json::to_string(&state)
            .map_err(|e| JsValue::from_str(&format!("serialize state error: {e}")))
    }
}
