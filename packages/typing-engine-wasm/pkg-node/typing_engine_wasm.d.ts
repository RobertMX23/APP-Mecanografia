/* tslint:disable */
/* eslint-disable */
export class WasmTypingSessionEngine {
  free(): void;
  constructor();
  load_session_json(capsule_json: string, profile_json: string, policy_json: string, session_id: string): string;
  process_key_input_json(input_json: string): string;
  handle_backspace_json(delete_word: boolean, timestamp_ms: number): string;
  pause(): void;
  resume(): void;
  finalize_session_json(fallback_now_ms: number): string;
  get_state_json(): string;
}
