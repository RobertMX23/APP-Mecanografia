/**
 * Hexagonal Adapter exposing the Rust/WASM engine behind SessionControllerPort.
 *
 * @adr ADR-0001, ADR-0005, ADR-0006
 * @contract packages/typing-engine/src/ports.ts (SessionControllerPort)
 * @nfr NFR-01 (<16ms local-first, 0 DOM imports)
 */

import type {
  ClockPort,
  ContentCapsule,
  ErrorPolicy,
  InputResultDTO,
  KeyboardProfile,
  KeyInputDTO,
  SessionControllerPort,
  SessionSummaryDTO,
  TelemetrySinkPort,
  TypingSessionState
} from "@app-mecanografia/typing-engine";

export interface RawWasmTypingEngine {
  load_session_json(
    capsuleJson: string,
    profileJson: string,
    policyJson: string,
    sessionId: string
  ): string;
  process_key_input_json(inputJson: string): string;
  handle_backspace_json(deleteWord: boolean, timestampMs: number): string;
  pause(): void;
  resume(): void;
  finalize_session_json(fallbackNowMs: number): string;
  get_state_json(): string;
}

interface RawSerializedState extends Omit<TypingSessionState, "charStates" | "everErrored"> {
  readonly charStates: readonly number[];
  readonly everErrored: readonly number[];
}

function hydrateState(raw: RawSerializedState): TypingSessionState {
  return {
    ...raw,
    charStates: Uint8Array.from(raw.charStates),
    everErrored: Uint8Array.from(raw.everErrored)
  };
}

export class WasmSessionControllerAdapter implements SessionControllerPort {
  private readonly wasm: RawWasmTypingEngine;
  private readonly clock: ClockPort;
  private readonly telemetry: TelemetrySinkPort | undefined;

  constructor(
    wasmInstance: RawWasmTypingEngine,
    clock: ClockPort,
    telemetry?: TelemetrySinkPort
  ) {
    this.wasm = wasmInstance;
    this.clock = clock;
    this.telemetry = telemetry;
  }

  public loadSession(
    capsule: ContentCapsule,
    profile: KeyboardProfile,
    policy: ErrorPolicy,
    sessionId = `sess-${Math.floor(this.clock.nowMs())}`
  ): TypingSessionState {
    const raw = JSON.parse(
      this.wasm.load_session_json(
        JSON.stringify(capsule),
        JSON.stringify(profile),
        JSON.stringify(policy),
        sessionId
      )
    ) as RawSerializedState;
    return hydrateState(raw);
  }

  public processKeyInput(input: KeyInputDTO): InputResultDTO {
    const withTs: KeyInputDTO = {
      ...input,
      timestampMs: input.timestampMs ?? this.clock.nowMs()
    };
    const res = JSON.parse(
      this.wasm.process_key_input_json(JSON.stringify(withTs))
    ) as InputResultDTO;
    if (res.event) {
      this.telemetry?.recordKeystroke(res.event);
    }
    return res;
  }

  public handleBackspace(deleteWord: boolean, timestampMs?: number): InputResultDTO {
    const nowMs = timestampMs ?? this.clock.nowMs();
    const res = JSON.parse(
      this.wasm.handle_backspace_json(deleteWord, nowMs)
    ) as InputResultDTO;
    if (res.event) {
      this.telemetry?.recordKeystroke(res.event);
    }
    return res;
  }

  public pause(): void {
    this.wasm.pause();
  }

  public resume(): void {
    this.wasm.resume();
  }

  public finalizeSession(): SessionSummaryDTO {
    const summary = JSON.parse(
      this.wasm.finalize_session_json(this.clock.nowMs())
    ) as SessionSummaryDTO;
    if (summary.status === "COMPLETED") {
      const st = this.getState();
      this.telemetry?.enqueueSessionSync(summary, [...st.keystrokes]);
    }
    return summary;
  }

  public getState(): TypingSessionState {
    const raw = JSON.parse(this.wasm.get_state_json()) as RawSerializedState;
    return hydrateState(raw);
  }
}
