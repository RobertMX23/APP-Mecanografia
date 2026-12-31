/**
 * @adr ADR-0001, ADR-0005, ADR-0006
 * @contract docs/arquitectura/diagramas/core-hexagonal-c4.md
 * @nfr NFR-01 (<16ms local-first, 0 DOM imports)
 */

import { evaluateIntegrity } from "./integrity.js";
import { computeLiveMetrics } from "./metrics.js";
import {
  IGNORED_MODIFIER_KEYS,
  normalizeIncomingKey,
  segmentGraphemes,
  stripDiacritics
} from "./normalizer.js";
import type {
  ClockPort,
  SessionControllerPort,
  TelemetrySinkPort
} from "./ports.js";
import {
  CharStateCode,
  type CharStateValue,
  type ContentCapsule,
  type ErrorPolicy,
  type InputResultDTO,
  type KeyboardProfile,
  type KeyInputDTO,
  type KeystrokeEvent,
  type SessionStatus,
  type SessionSummaryDTO,
  type TypingSessionState
} from "./types.js";

const EMPTY_CAPSULE: ContentCapsule = {
  capsuleId: "empty",
  trackType: "fundamentos",
  language: "es",
  charsetMode: "unicode",
  validateNewlines: false,
  rawTextNfc: ""
};

const DEFAULT_PROFILE: KeyboardProfile = {
  physical: "ISO",
  layoutId: "es-LA-qwerty",
  charsetMode: "unicode"
};

export class TypingSessionEngine implements SessionControllerPort {
  private readonly clock: ClockPort;
  private readonly telemetry: TelemetrySinkPort | undefined;

  private sessionId = "uninitialized";
  private status: SessionStatus = "IDLE";
  private capsule: ContentCapsule = EMPTY_CAPSULE;
  private targetGraphemes: string[] = [];
  private charStates: Uint8Array = new Uint8Array(0);
  private everErrored: Uint8Array = new Uint8Array(0);
  private caretIndex = 0;
  private errorPolicy: ErrorPolicy = "flow";
  private keyboard: KeyboardProfile = DEFAULT_PROFILE;
  private startedAtMs: number | null = null;
  private completedAtMs: number | null = null;
  private lastKeystrokeAtMs: number | null = null;
  private currentStreak = 0;
  private hadPendingDeadKey = false;
  private integrityViolation = false;
  private keystrokes: KeystrokeEvent[] = [];

  constructor(clock: ClockPort, telemetry?: TelemetrySinkPort) {
    this.clock = clock;
    this.telemetry = telemetry;
  }

  public loadSession(
    capsule: ContentCapsule,
    profile: KeyboardProfile,
    policy: ErrorPolicy,
    sessionId = `sess-${Math.floor(this.clock.nowMs())}`
  ): TypingSessionState {
    this.sessionId = sessionId;
    this.capsule = capsule;
    this.keyboard = profile;
    this.errorPolicy = policy;
    this.targetGraphemes = segmentGraphemes(capsule.rawTextNfc);
    this.charStates = new Uint8Array(this.targetGraphemes.length);
    this.everErrored = new Uint8Array(this.targetGraphemes.length);
    this.caretIndex = 0;
    this.startedAtMs = null;
    this.completedAtMs = null;
    this.lastKeystrokeAtMs = null;
    this.currentStreak = 0;
    this.hadPendingDeadKey = false;
    this.integrityViolation = false;
    this.keystrokes = [];
    this.status = this.targetGraphemes.length > 0 ? "READY" : "IDLE";

    return this.getState();
  }

  public processKeyInput(input: KeyInputDTO): InputResultDTO {
    const nowMs = input.timestampMs ?? this.clock.nowMs();

    // 1. Bloqueo de paste (antifraude)
    if (input.isPaste) {
      this.integrityViolation = true;
      if (this.capsule.trackType === "certificacion") {
        this.status = "INVALIDATED";
      }
      return this.buildIgnoredResult(nowMs, true);
    }

    // Si sesión no activa para escritura
    if (
      this.status === "IDLE" ||
      this.status === "COMPLETED" ||
      this.status === "INVALIDATED"
    ) {
      return this.buildIgnoredResult(nowMs, false);
    }

    if (this.status === "PAUSED") {
      this.status = "TYPING";
    }

    // 2. Modificadores puros ignorados
    if (IGNORED_MODIFIER_KEYS.has(input.key)) {
      return this.buildIgnoredResult(nowMs, false);
    }

    // 3. Backspace delegado
    if (input.key === "Backspace") {
      return this.handleBackspace(Boolean(input.ctrlKey || input.altKey), nowMs);
    }

    // 4. Teclas muertas / IME activo -> COMPOSING sin penalizar ni mover caret
    if (input.isDeadKey || input.key === "Dead" || input.isComposing) {
      this.status = "COMPOSING";
      this.hadPendingDeadKey = true;
      return this.buildIgnoredResult(nowMs, false);
    }

    const expectedChar = this.targetGraphemes[this.caretIndex];
    if (expectedChar === undefined) {
      return this.buildIgnoredResult(nowMs, false);
    }

    const normalizedKey = normalizeIncomingKey(
      input.key,
      this.capsule.charsetMode,
      this.capsule.validateNewlines
    );
    if (normalizedKey === null) {
      return this.buildIgnoredResult(nowMs, true);
    }

    // 5. Iniciar cronómetro en primera pulsación válida
    if (this.startedAtMs === null) {
      this.startedAtMs = nowMs;
    }
    const ikiMs =
      this.lastKeystrokeAtMs !== null ? Math.max(0, nowMs - this.lastKeystrokeAtMs) : 0;
    this.lastKeystrokeAtMs = nowMs;
    this.status = "TYPING";

    const isExactMatch = normalizedKey === expectedChar;
    const isDiacriticMatch =
      this.errorPolicy === "diacritic-tolerant" &&
      stripDiacritics(normalizedKey) === stripDiacritics(expectedChar);
    const isCorrect = isExactMatch || isDiacriticMatch;

    const prevCaretIndex = this.caretIndex;
    const mutatedIndex = prevCaretIndex;
    let newCharState: CharStateValue;
    let triggerShake = false;

    if (isCorrect) {
      const wasPreviouslyError =
        this.charStates[mutatedIndex] === CharStateCode.ERROR ||
        this.everErrored[mutatedIndex] === 1;
      newCharState = wasPreviouslyError
        ? CharStateCode.CORRECTED
        : CharStateCode.CORRECT;
      this.charStates[mutatedIndex] = newCharState;
      this.caretIndex++;
      this.currentStreak++;
    } else {
      newCharState = CharStateCode.ERROR;
      this.charStates[mutatedIndex] = newCharState;
      this.everErrored[mutatedIndex] = 1;
      this.currentStreak = 0;
      if (this.errorPolicy === "strict") {
        triggerShake = true;
      } else {
        this.caretIndex++;
      }
    }

    const event: KeystrokeEvent = {
      seqIdx: this.keystrokes.length,
      timestampMs: nowMs,
      ikiMs,
      physicalCode: input.physicalCode,
      expectedChar,
      actualChar: normalizedKey,
      isCorrect,
      isDeadKeyComposed: this.hadPendingDeadKey,
      caretIndex: prevCaretIndex
    };
    this.hadPendingDeadKey = false;
    this.keystrokes.push(event);
    this.telemetry?.recordKeystroke(event);

    // 6. Verificar fin de sesión
    if (this.caretIndex >= this.targetGraphemes.length) {
      this.status = "COMPLETED";
      this.completedAtMs = nowMs;
    }

    const liveMetrics = this.computeMetrics(nowMs);
    return {
      status: this.status,
      prevCaretIndex,
      nextCaretIndex: this.caretIndex,
      mutatedIndex,
      newCharState,
      triggerShake,
      ignored: false,
      liveMetrics,
      event
    };
  }

  public handleBackspace(deleteWord: boolean, timestampMs?: number): InputResultDTO {
    const nowMs = timestampMs ?? this.clock.nowMs();
    if (
      this.caretIndex <= 0 ||
      this.status === "COMPLETED" ||
      this.status === "INVALIDATED"
    ) {
      return this.buildIgnoredResult(nowMs, false);
    }

    // BUG-005 / Estándar examen: en modo strict no se permite retroceder sobre texto ya validado
    if (this.errorPolicy === "strict") {
      return this.buildIgnoredResult(nowMs, true);
    }

    const prevCaretIndex = this.caretIndex;
    if (deleteWord) {
      // Retrocede espacios inmediatos si los hay y luego hasta inicio de la palabra actual
      while (
        this.caretIndex > 0 &&
        this.targetGraphemes[this.caretIndex - 1] === " "
      ) {
        this.caretIndex--;
        this.charStates[this.caretIndex] = CharStateCode.PENDING;
      }
      while (
        this.caretIndex > 0 &&
        this.targetGraphemes[this.caretIndex - 1] !== " " &&
        this.targetGraphemes[this.caretIndex - 1] !== "\n"
      ) {
        this.caretIndex--;
        this.charStates[this.caretIndex] = CharStateCode.PENDING;
      }
    } else {
      this.caretIndex--;
      this.charStates[this.caretIndex] = CharStateCode.PENDING;
    }

    this.currentStreak = 0;
    const ikiMs =
      this.lastKeystrokeAtMs !== null ? Math.max(0, nowMs - this.lastKeystrokeAtMs) : 0;
    this.lastKeystrokeAtMs = nowMs;

    const event: KeystrokeEvent = {
      seqIdx: this.keystrokes.length,
      timestampMs: nowMs,
      ikiMs,
      physicalCode: "Backspace",
      expectedChar: this.targetGraphemes[this.caretIndex] ?? "",
      actualChar: "Backspace",
      isCorrect: true,
      isDeadKeyComposed: false,
      caretIndex: this.caretIndex,
      isCorrection: true
    };
    this.keystrokes.push(event);
    this.telemetry?.recordKeystroke(event);

    return {
      status: this.status,
      prevCaretIndex,
      nextCaretIndex: this.caretIndex,
      mutatedIndex: this.caretIndex,
      newCharState: CharStateCode.PENDING,
      triggerShake: false,
      ignored: false,
      liveMetrics: this.computeMetrics(nowMs),
      event
    };
  }

  public pause(): void {
    if (this.status === "TYPING" || this.status === "COMPOSING") {
      this.status = "PAUSED";
    }
  }

  public resume(): void {
    if (this.status === "PAUSED") {
      this.status = "TYPING";
    }
  }

  public finalizeSession(): SessionSummaryDTO {
    const endMs = this.completedAtMs ?? this.clock.nowMs();
    const metrics = this.computeMetrics(endMs);
    const integrity = evaluateIntegrity(this.keystrokes, this.integrityViolation);
    const elapsedMs =
      this.startedAtMs !== null ? Math.max(0, endMs - this.startedAtMs) : 0;

    const summary: SessionSummaryDTO = {
      sessionId: this.sessionId,
      capsuleId: this.capsule.capsuleId,
      status: this.status,
      grossWpm: metrics.grossWpm,
      netWpm: metrics.netWpm,
      cpm: metrics.cpm,
      accuracyPct: metrics.accuracyPct,
      avancePct: metrics.avancePct,
      correctedErrors: metrics.correctedErrors,
      uncorrectedErrors: metrics.uncorrectedErrors,
      integrityScore: integrity.integrityScore,
      isCertifiable:
        integrity.isCertifiable &&
        this.status === "COMPLETED" &&
        !this.integrityViolation,
      totalKeystrokes: this.keystrokes.length,
      elapsedMs
    };

    if (this.status === "COMPLETED") {
      this.status = "SYNCING";
      this.telemetry?.enqueueSessionSync(summary, [...this.keystrokes]);
    }

    return summary;
  }

  public getState(): TypingSessionState {
    return {
      sessionId: this.sessionId,
      status: this.status,
      capsule: this.capsule,
      targetGraphemes: [...this.targetGraphemes],
      charStates: new Uint8Array(this.charStates),
      everErrored: new Uint8Array(this.everErrored),
      caretIndex: this.caretIndex,
      errorPolicy: this.errorPolicy,
      keyboard: this.keyboard,
      startedAtMs: this.startedAtMs,
      completedAtMs: this.completedAtMs,
      keystrokes: [...this.keystrokes],
      integrityViolation: this.integrityViolation
    };
  }

  private computeMetrics(nowMs: number) {
    const effectiveNowMs =
      this.completedAtMs !== null &&
      (this.status === "COMPLETED" || this.status === "SYNCING")
        ? this.completedAtMs
        : nowMs;

    return computeLiveMetrics({
      charStates: this.charStates,
      caretIndex: this.caretIndex,
      totalGraphemes: this.targetGraphemes.length,
      keystrokes: this.keystrokes,
      startedAtMs: this.startedAtMs,
      nowMs: effectiveNowMs,
      currentStreak: this.currentStreak
    });
  }

  private buildIgnoredResult(nowMs: number, triggerShake: boolean): InputResultDTO {
    return {
      status: this.status,
      prevCaretIndex: this.caretIndex,
      nextCaretIndex: this.caretIndex,
      mutatedIndex: null,
      newCharState: null,
      triggerShake,
      ignored: true,
      liveMetrics: this.computeMetrics(nowMs),
      event: null
    };
  }
}
