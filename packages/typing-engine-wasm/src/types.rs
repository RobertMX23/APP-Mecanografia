//! Contract-First DTOs mirroring packages/typing-engine/src/types.ts
//! @adr ADR-0001, ADR-0005, ADR-0006
//! @contract contracts/schemas/session-dto.schema.json

use serde::{Deserialize, Serialize};

pub const CHAR_PENDING: u8 = 0;
pub const CHAR_CORRECT: u8 = 1;
pub const CHAR_ERROR: u8 = 2;
pub const CHAR_CORRECTED: u8 = 3;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum PhysicalStandard {
    ANSI,
    ISO,
    JIS,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum CharsetMode {
    Ascii,
    Unicode,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum ErrorPolicy {
    #[serde(rename = "flow")]
    Flow,
    #[serde(rename = "strict")]
    Strict,
    #[serde(rename = "diacritic-tolerant")]
    DiacriticTolerant,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "UPPERCASE")]
pub enum SessionStatus {
    Idle,
    Loading,
    Ready,
    Typing,
    Composing,
    Paused,
    Completed,
    Syncing,
    Invalidated,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KeyboardProfile {
    pub physical: PhysicalStandard,
    pub layout_id: String,
    pub charset_mode: CharsetMode,
}

impl Default for KeyboardProfile {
    fn default() -> Self {
        Self {
            physical: PhysicalStandard::ISO,
            layout_id: "es-LA-qwerty".to_string(),
            charset_mode: CharsetMode::Unicode,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ContentCapsule {
    pub capsule_id: String,
    pub track_type: String,
    pub language: String,
    pub charset_mode: CharsetMode,
    pub validate_newlines: bool,
    pub raw_text_nfc: String,
}

impl Default for ContentCapsule {
    fn default() -> Self {
        Self {
            capsule_id: "empty".to_string(),
            track_type: "fundamentos".to_string(),
            language: "es".to_string(),
            charset_mode: CharsetMode::Unicode,
            validate_newlines: false,
            raw_text_nfc: String::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KeyInputDTO {
    pub physical_code: String,
    pub key: String,
    pub is_composing: bool,
    pub is_dead_key: bool,
    pub is_paste: bool,
    pub timestamp_ms: f64,
    #[serde(default)]
    pub ctrl_key: bool,
    #[serde(default)]
    pub alt_key: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KeystrokeEvent {
    pub seq_idx: usize,
    pub timestamp_ms: f64,
    pub iki_ms: f64,
    pub physical_code: String,
    pub expected_char: String,
    pub actual_char: String,
    pub is_correct: bool,
    pub is_dead_key_composed: bool,
    pub caret_index: usize,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_correction: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionMetricsDTO {
    pub gross_wpm: f64,
    pub net_wpm: f64,
    pub cpm: f64,
    pub accuracy_pct: f64,
    pub avance_pct: f64,
    pub current_streak: usize,
    pub avg_iki_ms: f64,
    pub corrected_errors: usize,
    pub uncorrected_errors: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct InputResultDTO {
    pub status: SessionStatus,
    pub prev_caret_index: usize,
    pub next_caret_index: usize,
    pub mutated_index: Option<usize>,
    pub new_char_state: Option<u8>,
    pub trigger_shake: bool,
    pub ignored: bool,
    pub live_metrics: SessionMetricsDTO,
    pub event: Option<KeystrokeEvent>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TypingSessionState {
    pub session_id: String,
    pub status: SessionStatus,
    pub capsule: ContentCapsule,
    pub target_graphemes: Vec<String>,
    pub char_states: Vec<u8>,
    pub ever_errored: Vec<u8>,
    pub caret_index: usize,
    pub error_policy: ErrorPolicy,
    pub keyboard: KeyboardProfile,
    pub started_at_ms: Option<f64>,
    pub completed_at_ms: Option<f64>,
    pub keystrokes: Vec<KeystrokeEvent>,
    pub integrity_violation: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SessionSummaryDTO {
    pub session_id: String,
    pub capsule_id: String,
    pub status: SessionStatus,
    pub gross_wpm: f64,
    pub net_wpm: f64,
    pub cpm: f64,
    pub accuracy_pct: f64,
    pub avance_pct: f64,
    pub corrected_errors: usize,
    pub uncorrected_errors: usize,
    pub integrity_score: f64,
    pub is_certifiable: bool,
    pub total_keystrokes: usize,
    pub elapsed_ms: f64,
}
