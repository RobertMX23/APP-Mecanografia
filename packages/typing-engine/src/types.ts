/**
 * @adr ADR-0001, ADR-0005, ADR-0006
 * @contract contracts/schemas/session-dto.schema.json
 * @nfr NFR-01 (<16ms local-first, 0 DOM imports)
 */

export type PhysicalStandard = "ANSI" | "ISO" | "JIS";
export type CharsetMode = "ascii" | "unicode";
export type ErrorPolicy = "flow" | "strict" | "diacritic-tolerant";

export type TrackType =
  | "fundamentos"
  | "positivo"
  | "poesia"
  | "narrativa"
  | "correo"
  | "noticias"
  | "codigo"
  | "ai_agents"
  | "certificacion";

export type SessionStatus =
  | "IDLE"
  | "LOADING"
  | "READY"
  | "TYPING"
  | "COMPOSING"
  | "PAUSED"
  | "COMPLETED"
  | "SYNCING"
  | "INVALIDATED";

export const CharStateCode = {
  PENDING: 0,
  CORRECT: 1,
  ERROR: 2,
  CORRECTED: 3
} as const;

export type CharStateValue = (typeof CharStateCode)[keyof typeof CharStateCode];

export interface KeyboardProfile {
  readonly physical: PhysicalStandard;
  readonly layoutId: string;
  readonly charsetMode: CharsetMode;
}

export interface ContentCapsule {
  readonly capsuleId: string;
  readonly trackType: TrackType;
  readonly language: "es" | "en" | "bilingual";
  readonly charsetMode: CharsetMode;
  readonly validateNewlines: boolean;
  readonly rawTextNfc: string;
}

export interface KeyInputDTO {
  readonly physicalCode: string;
  readonly key: string;
  readonly isComposing: boolean;
  readonly isDeadKey: boolean;
  readonly isPaste: boolean;
  readonly timestampMs: number;
  readonly ctrlKey?: boolean;
  readonly altKey?: boolean;
}

export interface KeystrokeEvent {
  readonly seqIdx: number;
  readonly timestampMs: number;
  readonly ikiMs: number;
  readonly physicalCode: string;
  readonly expectedChar: string;
  readonly actualChar: string;
  readonly isCorrect: boolean;
  readonly isDeadKeyComposed: boolean;
  readonly caretIndex: number;
  readonly isCorrection?: boolean;
}

export interface SessionMetricsDTO {
  readonly grossWpm: number;
  readonly netWpm: number;
  readonly cpm: number;
  readonly accuracyPct: number;
  readonly avancePct: number;
  readonly currentStreak: number;
  readonly avgIkiMs: number;
  readonly correctedErrors: number;
  readonly uncorrectedErrors: number;
}

export interface InputResultDTO {
  readonly status: SessionStatus;
  readonly prevCaretIndex: number;
  readonly nextCaretIndex: number;
  readonly mutatedIndex: number | null;
  readonly newCharState: CharStateValue | null;
  readonly triggerShake: boolean;
  readonly ignored: boolean;
  readonly liveMetrics: SessionMetricsDTO;
  readonly event: KeystrokeEvent | null;
}

export interface TypingSessionState {
  readonly sessionId: string;
  readonly status: SessionStatus;
  readonly capsule: ContentCapsule;
  readonly targetGraphemes: readonly string[];
  readonly charStates: Uint8Array;
  readonly everErrored: Uint8Array;
  readonly caretIndex: number;
  readonly errorPolicy: ErrorPolicy;
  readonly keyboard: KeyboardProfile;
  readonly startedAtMs: number | null;
  readonly completedAtMs: number | null;
  readonly keystrokes: readonly KeystrokeEvent[];
  readonly integrityViolation: boolean;
}

export interface SessionSummaryDTO {
  readonly sessionId: string;
  readonly capsuleId: string;
  readonly status: SessionStatus;
  readonly grossWpm: number;
  readonly netWpm: number;
  readonly cpm: number;
  readonly accuracyPct: number;
  readonly avancePct: number;
  readonly correctedErrors: number;
  readonly uncorrectedErrors: number;
  readonly integrityScore: number;
  readonly isCertifiable: boolean;
  readonly totalKeystrokes: number;
  readonly elapsedMs: number;
}
