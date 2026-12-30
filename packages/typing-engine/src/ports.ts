/**
 * @adr ADR-0001, ADR-0005, ADR-0006
 * @contract docs/arquitectura/diagramas/core-hexagonal-c4.md
 * @nfr NFR-01 (<16ms local-first), NFR-05 (offline-first)
 */

import type {
  ContentCapsule,
  ErrorPolicy,
  InputResultDTO,
  KeyboardProfile,
  KeyInputDTO,
  KeystrokeEvent,
  SessionSummaryDTO,
  TypingSessionState
} from "./types.js";

export interface ClockPort {
  nowMs(): number;
}

export interface TelemetrySinkPort {
  recordKeystroke(event: KeystrokeEvent): void;
  enqueueSessionSync(
    summary: SessionSummaryDTO,
    batch: readonly KeystrokeEvent[]
  ): void;
}

export interface SessionControllerPort {
  loadSession(
    capsule: ContentCapsule,
    profile: KeyboardProfile,
    policy: ErrorPolicy,
    sessionId?: string
  ): TypingSessionState;
  processKeyInput(input: KeyInputDTO): InputResultDTO;
  handleBackspace(deleteWord: boolean, timestampMs?: number): InputResultDTO;
  pause(): void;
  resume(): void;
  finalizeSession(): SessionSummaryDTO;
  getState(): TypingSessionState;
}
