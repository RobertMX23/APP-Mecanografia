//! Pure Rust hexagonal TypingSessionEngine (0 DOM, 0 JS imports).
//! 1:1 behavioral parity with packages/typing-engine/src/session-engine.ts.
//!
//! @adr ADR-0001, ADR-0005, ADR-0006
//! @nfr NFR-01 (<16ms local-first)

use unicode_normalization::UnicodeNormalization;
use unicode_segmentation::UnicodeSegmentation;

use crate::types::{
    CharsetMode, ContentCapsule, ErrorPolicy, InputResultDTO, KeyInputDTO, KeyboardProfile,
    KeystrokeEvent, SessionMetricsDTO, SessionStatus, SessionSummaryDTO, TypingSessionState,
    CHAR_CORRECT, CHAR_CORRECTED, CHAR_ERROR, CHAR_PENDING,
};

const MIN_HUMAN_IKI_MS: f64 = 15.0;

fn is_ignored_modifier_key(key: &str) -> bool {
    matches!(
        key,
        "Shift"
            | "Control"
            | "Alt"
            | "AltGraph"
            | "Meta"
            | "CapsLock"
            | "NumLock"
            | "ScrollLock"
            | "Escape"
            | "ArrowUp"
            | "ArrowDown"
            | "ArrowLeft"
            | "ArrowRight"
            | "Home"
            | "End"
            | "PageUp"
            | "PageDown"
            | "Insert"
            | "F1"
            | "F2"
            | "F3"
            | "F4"
            | "F5"
            | "F6"
            | "F7"
            | "F8"
            | "F9"
            | "F10"
            | "F11"
            | "F12"
    )
}

fn round_decimals(val: f64, places: i32) -> f64 {
    let factor = 10_f64.powi(places);
    (val * factor).round() / factor
}

fn segment_graphemes(raw: &str) -> Vec<String> {
    let nfc: String = raw.nfc().collect();
    let unified = nfc.replace("\r\n", "\n");
    unified.graphemes(true).map(|g| g.to_string()).collect()
}

fn is_printable_ascii(s: &str) -> bool {
    if s == "\n" || s == "\t" {
        return true;
    }
    let mut chars = s.chars();
    match (chars.next(), chars.next()) {
        (Some(c), None) => {
            let code = c as u32;
            (32..=126).contains(&code)
        }
        _ => false,
    }
}

fn strip_diacritics(s: &str) -> String {
    s.nfd()
        .filter(|c| !('\u{0300}'..='\u{036f}').contains(c))
        .collect()
}

fn normalize_incoming_key(
    raw_key: &str,
    charset_mode: &CharsetMode,
    validate_newlines: bool,
) -> Option<String> {
    if raw_key == "Enter" {
        return Some(if validate_newlines { "\n" } else { " " }.to_string());
    }
    if raw_key == "Tab" {
        return Some("\t".to_string());
    }
    let nfc: String = raw_key.nfc().collect();
    if matches!(charset_mode, CharsetMode::Ascii) && !is_printable_ascii(&nfc) {
        return None;
    }
    Some(nfc)
}

fn evaluate_integrity(keystrokes: &[KeystrokeEvent], had_violation: bool) -> (f64, bool) {
    if had_violation {
        return (0.0, false);
    }
    let non_correction: Vec<&KeystrokeEvent> = keystrokes
        .iter()
        .filter(|k| !k.is_correction.unwrap_or(false))
        .collect();
    let intervals: Vec<f64> = non_correction.iter().skip(1).map(|k| k.iki_ms).collect();
    if intervals.len() < 3 {
        return (1.0, true);
    }

    let inhuman_count = intervals
        .iter()
        .filter(|&&iki| iki < MIN_HUMAN_IKI_MS)
        .count();
    let inhuman_ratio = inhuman_count as f64 / intervals.len() as f64;

    let mean = intervals.iter().sum::<f64>() / intervals.len() as f64;
    let variance = intervals
        .iter()
        .map(|v| (v - mean).powi(2))
        .sum::<f64>()
        / intervals.len() as f64;
    let std_dev = variance.sqrt();

    let bot_penalty = if std_dev < 1.5 && intervals.len() >= 8 {
        0.5
    } else {
        0.0
    };
    let raw_score = (1.0 - inhuman_ratio - bot_penalty).clamp(0.0, 1.0);
    let score = round_decimals(raw_score, 3);
    (score, score >= 0.85)
}

pub struct RustTypingSessionEngine {
    session_id: String,
    status: SessionStatus,
    capsule: ContentCapsule,
    target_graphemes: Vec<String>,
    char_states: Vec<u8>,
    ever_errored: Vec<u8>,
    caret_index: usize,
    error_policy: ErrorPolicy,
    keyboard: KeyboardProfile,
    started_at_ms: Option<f64>,
    completed_at_ms: Option<f64>,
    last_keystroke_at_ms: Option<f64>,
    current_streak: usize,
    had_pending_dead_key: bool,
    integrity_violation: bool,
    keystrokes: Vec<KeystrokeEvent>,
}

impl Default for RustTypingSessionEngine {
    fn default() -> Self {
        Self::new()
    }
}

impl RustTypingSessionEngine {
    pub fn new() -> Self {
        Self {
            session_id: "uninitialized".to_string(),
            status: SessionStatus::Idle,
            capsule: ContentCapsule::default(),
            target_graphemes: Vec::new(),
            char_states: Vec::new(),
            ever_errored: Vec::new(),
            caret_index: 0,
            error_policy: ErrorPolicy::Flow,
            keyboard: KeyboardProfile::default(),
            started_at_ms: None,
            completed_at_ms: None,
            last_keystroke_at_ms: None,
            current_streak: 0,
            had_pending_dead_key: false,
            integrity_violation: false,
            keystrokes: Vec::new(),
        }
    }

    pub fn load_session(
        &mut self,
        capsule: ContentCapsule,
        profile: KeyboardProfile,
        policy: ErrorPolicy,
        session_id: String,
    ) -> TypingSessionState {
        self.session_id = session_id;
        self.target_graphemes = segment_graphemes(&capsule.raw_text_nfc);
        let len = self.target_graphemes.len();
        self.capsule = capsule;
        self.keyboard = profile;
        self.error_policy = policy;
        self.char_states = vec![CHAR_PENDING; len];
        self.ever_errored = vec![0; len];
        self.caret_index = 0;
        self.started_at_ms = None;
        self.completed_at_ms = None;
        self.last_keystroke_at_ms = None;
        self.current_streak = 0;
        self.had_pending_dead_key = false;
        self.integrity_violation = false;
        self.keystrokes.clear();
        self.status = if len > 0 {
            SessionStatus::Ready
        } else {
            SessionStatus::Idle
        };
        self.get_state()
    }

    pub fn process_key_input(&mut self, input: KeyInputDTO) -> InputResultDTO {
        let now_ms = input.timestamp_ms;

        // 1. Anti-fraud paste guard
        if input.is_paste {
            self.integrity_violation = true;
            if self.capsule.track_type == "certificacion" {
                self.status = SessionStatus::Invalidated;
            }
            return self.build_ignored_result(now_ms, true);
        }

        if matches!(
            self.status,
            SessionStatus::Idle | SessionStatus::Completed | SessionStatus::Invalidated
        ) {
            return self.build_ignored_result(now_ms, false);
        }

        if matches!(self.status, SessionStatus::Paused) {
            self.status = SessionStatus::Typing;
        }

        // 2. Pure modifiers ignored
        if is_ignored_modifier_key(&input.key) {
            return self.build_ignored_result(now_ms, false);
        }

        // 3. Backspace delegated
        if input.key == "Backspace" {
            return self.handle_backspace(input.ctrl_key || input.alt_key, now_ms);
        }

        // 4. Dead keys / IME composing
        if input.is_dead_key || input.key == "Dead" || input.is_composing {
            self.status = SessionStatus::Composing;
            self.had_pending_dead_key = true;
            return self.build_ignored_result(now_ms, false);
        }

        let expected_char = match self.target_graphemes.get(self.caret_index) {
            Some(c) => c.clone(),
            None => return self.build_ignored_result(now_ms, false),
        };

        let normalized_key = match normalize_incoming_key(
            &input.key,
            &self.capsule.charset_mode,
            self.capsule.validate_newlines,
        ) {
            Some(k) => k,
            None => return self.build_ignored_result(now_ms, true),
        };

        // 5. Start timer on first valid keystroke
        if self.started_at_ms.is_none() {
            self.started_at_ms = Some(now_ms);
        }
        let iki_ms = match self.last_keystroke_at_ms {
            Some(prev) => (now_ms - prev).max(0.0),
            None => 0.0,
        };
        self.last_keystroke_at_ms = Some(now_ms);
        self.status = SessionStatus::Typing;

        let is_exact_match = normalized_key == expected_char;
        let is_diacritic_match = matches!(self.error_policy, ErrorPolicy::DiacriticTolerant)
            && strip_diacritics(&normalized_key) == strip_diacritics(&expected_char);
        let is_correct = is_exact_match || is_diacritic_match;

        let prev_caret_index = self.caret_index;
        let mutated_index = prev_caret_index;
        let new_char_state: u8;
        let mut trigger_shake = false;

        if is_correct {
            let was_err = self.char_states[mutated_index] == CHAR_ERROR
                || self.ever_errored[mutated_index] == 1;
            new_char_state = if was_err {
                CHAR_CORRECTED
            } else {
                CHAR_CORRECT
            };
            self.char_states[mutated_index] = new_char_state;
            self.caret_index += 1;
            self.current_streak += 1;
        } else {
            new_char_state = CHAR_ERROR;
            self.char_states[mutated_index] = new_char_state;
            self.ever_errored[mutated_index] = 1;
            self.current_streak = 0;
            if matches!(self.error_policy, ErrorPolicy::Strict) {
                trigger_shake = true;
            } else {
                self.caret_index += 1;
            }
        }

        let event = KeystrokeEvent {
            seq_idx: self.keystrokes.len(),
            timestamp_ms: now_ms,
            iki_ms,
            physical_code: input.physical_code,
            expected_char,
            actual_char: normalized_key,
            is_correct,
            is_dead_key_composed: self.had_pending_dead_key,
            caret_index: prev_caret_index,
            is_correction: None,
        };
        self.had_pending_dead_key = false;
        self.keystrokes.push(event.clone());

        // 6. Session completion check
        if self.caret_index >= self.target_graphemes.len() {
            self.status = SessionStatus::Completed;
            self.completed_at_ms = Some(now_ms);
        }

        let live_metrics = self.compute_metrics(now_ms);
        InputResultDTO {
            status: self.status.clone(),
            prev_caret_index,
            next_caret_index: self.caret_index,
            mutated_index: Some(mutated_index),
            new_char_state: Some(new_char_state),
            trigger_shake,
            ignored: false,
            live_metrics,
            event: Some(event),
        }
    }

    pub fn handle_backspace(&mut self, delete_word: bool, now_ms: f64) -> InputResultDTO {
        if self.caret_index == 0
            || matches!(
                self.status,
                SessionStatus::Completed | SessionStatus::Invalidated
            )
        {
            return self.build_ignored_result(now_ms, false);
        }

        if matches!(self.error_policy, ErrorPolicy::Strict) {
            return self.build_ignored_result(now_ms, true);
        }

        let prev_caret_index = self.caret_index;
        if delete_word {
            while self.caret_index > 0 && self.target_graphemes[self.caret_index - 1] == " " {
                self.caret_index -= 1;
                self.char_states[self.caret_index] = CHAR_PENDING;
            }
            while self.caret_index > 0
                && self.target_graphemes[self.caret_index - 1] != " "
                && self.target_graphemes[self.caret_index - 1] != "\n"
            {
                self.caret_index -= 1;
                self.char_states[self.caret_index] = CHAR_PENDING;
            }
        } else {
            self.caret_index -= 1;
            self.char_states[self.caret_index] = CHAR_PENDING;
        }

        self.current_streak = 0;
        let iki_ms = match self.last_keystroke_at_ms {
            Some(prev) => (now_ms - prev).max(0.0),
            None => 0.0,
        };
        self.last_keystroke_at_ms = Some(now_ms);

        let expected = self
            .target_graphemes
            .get(self.caret_index)
            .cloned()
            .unwrap_or_default();
        let event = KeystrokeEvent {
            seq_idx: self.keystrokes.len(),
            timestamp_ms: now_ms,
            iki_ms,
            physical_code: "Backspace".to_string(),
            expected_char: expected,
            actual_char: "Backspace".to_string(),
            is_correct: true,
            is_dead_key_composed: false,
            caret_index: self.caret_index,
            is_correction: Some(true),
        };
        self.keystrokes.push(event.clone());

        InputResultDTO {
            status: self.status.clone(),
            prev_caret_index,
            next_caret_index: self.caret_index,
            mutated_index: Some(self.caret_index),
            new_char_state: Some(CHAR_PENDING),
            trigger_shake: false,
            ignored: false,
            live_metrics: self.compute_metrics(now_ms),
            event: Some(event),
        }
    }

    pub fn pause(&mut self) {
        if matches!(
            self.status,
            SessionStatus::Typing | SessionStatus::Composing
        ) {
            self.status = SessionStatus::Paused;
        }
    }

    pub fn resume(&mut self) {
        if matches!(self.status, SessionStatus::Paused) {
            self.status = SessionStatus::Typing;
        }
    }

    pub fn finalize_session(&mut self, fallback_now_ms: f64) -> SessionSummaryDTO {
        let end_ms = self.completed_at_ms.unwrap_or(fallback_now_ms);
        let metrics = self.compute_metrics(end_ms);
        let (integrity_score, is_cert_iki) =
            evaluate_integrity(&self.keystrokes, self.integrity_violation);
        let elapsed_ms = match self.started_at_ms {
            Some(start) => (end_ms - start).max(0.0),
            None => 0.0,
        };

        let is_completed = matches!(self.status, SessionStatus::Completed);
        let summary = SessionSummaryDTO {
            session_id: self.session_id.clone(),
            capsule_id: self.capsule.capsule_id.clone(),
            status: self.status.clone(),
            gross_wpm: metrics.gross_wpm,
            net_wpm: metrics.net_wpm,
            cpm: metrics.cpm,
            accuracy_pct: metrics.accuracy_pct,
            avance_pct: metrics.avance_pct,
            corrected_errors: metrics.corrected_errors,
            uncorrected_errors: metrics.uncorrected_errors,
            integrity_score,
            is_certifiable: is_cert_iki && is_completed && !self.integrity_violation,
            total_keystrokes: self.keystrokes.len(),
            elapsed_ms,
        };

        if is_completed {
            self.status = SessionStatus::Syncing;
        }

        summary
    }

    pub fn get_state(&self) -> TypingSessionState {
        TypingSessionState {
            session_id: self.session_id.clone(),
            status: self.status.clone(),
            capsule: self.capsule.clone(),
            target_graphemes: self.target_graphemes.clone(),
            char_states: self.char_states.clone(),
            ever_errored: self.ever_errored.clone(),
            caret_index: self.caret_index,
            error_policy: self.error_policy.clone(),
            keyboard: self.keyboard.clone(),
            started_at_ms: self.started_at_ms,
            completed_at_ms: self.completed_at_ms,
            keystrokes: self.keystrokes.clone(),
            integrity_violation: self.integrity_violation,
        }
    }

    fn compute_metrics(&self, now_ms: f64) -> SessionMetricsDTO {
        let effective_now = match self.completed_at_ms {
            Some(done)
                if matches!(self.status, SessionStatus::Completed | SessionStatus::Syncing) =>
            {
                done
            }
            _ => now_ms,
        };

        let total_graphemes = self.target_graphemes.len();
        let avance_pct = if total_graphemes > 0 {
            round_decimals((self.caret_index as f64 / total_graphemes as f64) * 100.0, 2).min(100.0)
        } else {
            0.0
        };

        let non_correction: Vec<&KeystrokeEvent> = self
            .keystrokes
            .iter()
            .filter(|k| !k.is_correction.unwrap_or(false))
            .collect();
        let total_typed = non_correction.len();
        let correct_typed = non_correction.iter().filter(|k| k.is_correct).count();

        let accuracy_pct = if total_typed > 0 {
            round_decimals((correct_typed as f64 / total_typed as f64) * 100.0, 2)
        } else {
            100.0
        };

        let uncorrected_errors = self
            .char_states
            .iter()
            .filter(|&&c| c == CHAR_ERROR)
            .count();
        let corrected_errors = self
            .char_states
            .iter()
            .filter(|&&c| c == CHAR_CORRECTED)
            .count();

        let elapsed_ms = match self.started_at_ms {
            Some(start) => (effective_now - start).max(0.0),
            None => 0.0,
        };
        let elapsed_min = elapsed_ms / 60_000.0;

        let cpm = if elapsed_min > 0.0 {
            round_decimals(correct_typed as f64 / elapsed_min, 1)
        } else {
            0.0
        };
        let gross_wpm = if elapsed_min > 0.0 {
            round_decimals((total_typed as f64 / 5.0) / elapsed_min, 2)
        } else {
            0.0
        };
        let net_wpm = if elapsed_min > 0.0 {
            round_decimals(
                ((correct_typed as f64 / 5.0) - uncorrected_errors as f64).max(0.0) / elapsed_min,
                2,
            )
        } else {
            0.0
        };

        let iki_vals: Vec<f64> = non_correction
            .iter()
            .skip(1)
            .map(|k| k.iki_ms)
            .filter(|&v| v > 0.0)
            .collect();
        let avg_iki_ms = if !iki_vals.is_empty() {
            round_decimals(iki_vals.iter().sum::<f64>() / iki_vals.len() as f64, 2)
        } else {
            0.0
        };

        SessionMetricsDTO {
            gross_wpm,
            net_wpm,
            cpm,
            accuracy_pct,
            avance_pct,
            current_streak: self.current_streak,
            avg_iki_ms,
            corrected_errors,
            uncorrected_errors,
        }
    }

    fn build_ignored_result(&self, now_ms: f64, trigger_shake: bool) -> InputResultDTO {
        InputResultDTO {
            status: self.status.clone(),
            prev_caret_index: self.caret_index,
            next_caret_index: self.caret_index,
            mutated_index: None,
            new_char_state: None,
            trigger_shake,
            ignored: true,
            live_metrics: self.compute_metrics(now_ms),
            event: None,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::types::PhysicalStandard;

    fn iso_profile() -> KeyboardProfile {
        KeyboardProfile {
            physical: PhysicalStandard::ISO,
            layout_id: "es-LA-qwerty".to_string(),
            charset_mode: CharsetMode::Unicode,
        }
    }

    #[test]
    fn test_dead_key_and_unicode_nfc_composition() {
        let mut engine = RustTypingSessionEngine::new();
        engine.load_session(
            ContentCapsule {
                capsule_id: "cap-es-1".to_string(),
                track_type: "positivo".to_string(),
                language: "es".to_string(),
                charset_mode: CharsetMode::Unicode,
                validate_newlines: false,
                raw_text_nfc: "a\u{0301}".to_string(), // NFD -> NFC "á"
            },
            iso_profile(),
            ErrorPolicy::Flow,
            "s-1".to_string(),
        );

        let dead = engine.process_key_input(KeyInputDTO {
            physical_code: "BracketLeft".to_string(),
            key: "Dead".to_string(),
            is_composing: false,
            is_dead_key: true,
            is_paste: false,
            timestamp_ms: 1100.0,
            ctrl_key: false,
            alt_key: false,
        });
        assert_eq!(dead.status, SessionStatus::Composing);
        assert!(dead.ignored);

        let composed = engine.process_key_input(KeyInputDTO {
            physical_code: "KeyA".to_string(),
            key: "á".to_string(),
            is_composing: false,
            is_dead_key: false,
            is_paste: false,
            timestamp_ms: 1220.0,
            ctrl_key: false,
            alt_key: false,
        });
        assert_eq!(composed.status, SessionStatus::Completed);
        assert_eq!(composed.next_caret_index, 1);
        assert_eq!(composed.new_char_state, Some(CHAR_CORRECT));
        assert!(composed.event.unwrap().is_dead_key_composed);
    }

    #[test]
    fn test_backspace_preserves_ever_errored_and_marks_corrected() {
        let mut engine = RustTypingSessionEngine::new();
        engine.load_session(
            ContentCapsule {
                capsule_id: "cap-err".to_string(),
                track_type: "fundamentos".to_string(),
                language: "es".to_string(),
                charset_mode: CharsetMode::Unicode,
                validate_newlines: false,
                raw_text_nfc: "ab".to_string(),
            },
            iso_profile(),
            ErrorPolicy::Flow,
            "s-2".to_string(),
        );

        let wrong = engine.process_key_input(KeyInputDTO {
            physical_code: "KeyX".to_string(),
            key: "x".to_string(),
            is_composing: false,
            is_dead_key: false,
            is_paste: false,
            timestamp_ms: 1000.0,
            ctrl_key: false,
            alt_key: false,
        });
        assert_eq!(wrong.new_char_state, Some(CHAR_ERROR));

        let bs = engine.handle_backspace(false, 1100.0);
        assert_eq!(bs.next_caret_index, 0);

        let fixed = engine.process_key_input(KeyInputDTO {
            physical_code: "KeyA".to_string(),
            key: "a".to_string(),
            is_composing: false,
            is_dead_key: false,
            is_paste: false,
            timestamp_ms: 1250.0,
            ctrl_key: false,
            alt_key: false,
        });
        assert_eq!(fixed.new_char_state, Some(CHAR_CORRECTED));
        assert_eq!(fixed.live_metrics.corrected_errors, 1);
    }

    #[test]
    fn test_paste_invalidates_certification_session() {
        let mut engine = RustTypingSessionEngine::new();
        engine.load_session(
            ContentCapsule {
                capsule_id: "cap-cert".to_string(),
                track_type: "certificacion".to_string(),
                language: "es".to_string(),
                charset_mode: CharsetMode::Unicode,
                validate_newlines: false,
                raw_text_nfc: "hola".to_string(),
            },
            iso_profile(),
            ErrorPolicy::Strict,
            "s-3".to_string(),
        );

        let res = engine.process_key_input(KeyInputDTO {
            physical_code: "KeyV".to_string(),
            key: "v".to_string(),
            is_composing: false,
            is_dead_key: false,
            is_paste: true,
            timestamp_ms: 1000.0,
            ctrl_key: true,
            alt_key: false,
        });
        assert_eq!(res.status, SessionStatus::Invalidated);
        assert!(res.trigger_shake);
        let summary = engine.finalize_session(1500.0);
        assert!(!summary.is_certifiable);
        assert_eq!(summary.integrity_score, 0.0);
    }
}
