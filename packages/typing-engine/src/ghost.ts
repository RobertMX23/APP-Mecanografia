/**
 * Pure GhostTrack recorder & O(log N) playback sampler (0 DOM dependencies).
 *
 * @adr ADR-0001, ADR-0002
 * @contract docs/arquitectura/diagramas/modelo-datos-erd.md (GHOST_TRACK)
 * @nfr NFR-01 (O(log N) zero-allocation lookup for GPU translate3d Ghost Caret < 16 ms)
 */

import type { KeystrokeEvent } from "./types.js";

export interface GhostKeyframe {
  readonly elapsedMs: number;
  readonly caretIndex: number;
}

export interface GhostTrackDTO {
  readonly capsuleId: string;
  readonly netWpm: number;
  readonly label: string;
  readonly keyframes: readonly GhostKeyframe[];
}

/**
 * Extracts a compact, monotonically increasing GhostTrack timeline from keystroke telemetry.
 */
export function buildGhostFromKeystrokes(
  capsuleId: string,
  netWpm: number,
  events: readonly KeystrokeEvent[],
  label = "Tu mejor marca"
): GhostTrackDTO {
  if (events.length === 0) {
    return { capsuleId, netWpm: Math.max(0, netWpm), label, keyframes: [] };
  }

  const t0 = events[0]!.timestampMs;
  const frames: GhostKeyframe[] = [{ elapsedMs: 0, caretIndex: 0 }];
  let maxCaret = 0;

  for (const ev of events) {
    const nextCaret = ev.isCorrect ? ev.caretIndex + 1 : ev.caretIndex;
    if (nextCaret > maxCaret) {
      maxCaret = nextCaret;
      frames.push({
        elapsedMs: Math.max(0, Math.round(ev.timestampMs - t0)),
        caretIndex: nextCaret
      });
    }
  }

  return {
    capsuleId,
    netWpm: Math.round(Math.max(0, netWpm) * 10) / 10,
    label,
    keyframes: frames
  };
}

/**
 * Generates a smooth constant-pace reference GhostTrack (e.g. 45 WPM) when no prior run exists.
 * Standard WPM = 5 characters per word -> msPerChar = 60_000 / (targetWpm * 5).
 */
export function buildPacerGhost(
  capsuleId: string,
  graphemeCount: number,
  targetWpm = 45,
  label?: string
): GhostTrackDTO {
  const safeWpm = Math.max(10, Math.min(200, targetWpm));
  const msPerChar = 60000 / (safeWpm * 5);
  const frames: GhostKeyframe[] = [{ elapsedMs: 0, caretIndex: 0 }];
  for (let i = 1; i <= graphemeCount; i += 1) {
    frames.push({
      elapsedMs: Math.round(i * msPerChar),
      caretIndex: i
    });
  }
  return {
    capsuleId,
    netWpm: safeWpm,
    label: label ?? `Ghost ${safeWpm} WPM`,
    keyframes: frames
  };
}

/**
 * O(log N) binary search returning the Ghost's caretIndex at elapsedMs (zero allocations).
 */
export function sampleGhostCaretIndex(ghost: GhostTrackDTO | null | undefined, elapsedMs: number): number {
  if (!ghost || ghost.keyframes.length === 0 || elapsedMs <= 0) {
    return 0;
  }
  const frames = ghost.keyframes;
  const last = frames[frames.length - 1]!;
  if (elapsedMs >= last.elapsedMs) {
    return last.caretIndex;
  }

  let lo = 0;
  let hi = frames.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (frames[mid]!.elapsedMs <= elapsedMs) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  return frames[lo]!.caretIndex;
}

export type GhostOutcomeKind =
  | "new_record_saved"
  | "guest_victory_hook"
  | "speed_without_accuracy"
  | "ghost_won";

export interface GhostOutcomeDTO {
  readonly kind: GhostOutcomeKind;
  readonly deltaWpm: number;
  readonly ghostWpm: number;
  readonly ghostLabel: string;
  readonly shouldSaveRecord: boolean;
  readonly isFirstRecord: boolean;
}

export const MIN_GHOST_RECORD_ACCURACY_PCT = 90;

/**
 * Pure domain rule (SoC): decides whether a completed session improves the user's
 * personal best Ghost independently of which visual Ghost/Pacer was active on screen.
 */
export function shouldUpdatePersonalRecord(
  userNetWpm: number,
  userAccuracyPct: number,
  currentRecordWpm: number | null | undefined
): boolean {
  if (userNetWpm <= 0 || userAccuracyPct < MIN_GHOST_RECORD_ACCURACY_PCT) {
    return false;
  }
  if (currentRecordWpm === null || currentRecordWpm === undefined) {
    return true;
  }
  return userNetWpm > currentRecordWpm;
}

/**
 * Pure domain evaluator for the Ghost Hook (UX-09 / ADR-0004):
 * - Registered user beating Ghost with >= 90% accuracy -> saves new personal Ghost record.
 * - Guest beating Ghost with >= 90% accuracy -> shows victory + free account conversion hook.
 * - Beating Ghost speed with < 90% accuracy -> reinforces accuracy over raw speed.
 * - Slower than Ghost -> prompts rematch.
 */
export function evaluateGhostOutcome(
  userNetWpm: number,
  userAccuracyPct: number,
  ghost: GhostTrackDTO | null | undefined,
  isAuthenticated: boolean
): GhostOutcomeDTO | null {
  // BUG-022: 1er intento sin ghost previo -> guarda 1er récord si netWpm > 0 y precisión >= 90% (registrado o Guest)
  if (!ghost || ghost.keyframes.length < 2) {
    if (userNetWpm <= 0) {
      return null;
    }
    const roundedWpm = Math.round(userNetWpm * 10) / 10;
    if (userAccuracyPct < MIN_GHOST_RECORD_ACCURACY_PCT) {
      return {
        kind: "speed_without_accuracy",
        deltaWpm: roundedWpm,
        ghostWpm: 0,
        ghostLabel: "1er intento",
        shouldSaveRecord: false,
        isFirstRecord: true
      };
    }
    return {
      kind: isAuthenticated ? "new_record_saved" : "guest_victory_hook",
      deltaWpm: roundedWpm,
      ghostWpm: 0,
      ghostLabel: "1er intento",
      shouldSaveRecord: true,
      isFirstRecord: true
    };
  }
  const delta = Math.round((userNetWpm - ghost.netWpm) * 10) / 10;
  if (delta > 0) {
    if (userAccuracyPct < MIN_GHOST_RECORD_ACCURACY_PCT) {
      return {
        kind: "speed_without_accuracy",
        deltaWpm: delta,
        ghostWpm: ghost.netWpm,
        ghostLabel: ghost.label,
        shouldSaveRecord: false,
        isFirstRecord: false
      };
    }
    if (isAuthenticated) {
      return {
        kind: "new_record_saved",
        deltaWpm: delta,
        ghostWpm: ghost.netWpm,
        ghostLabel: ghost.label,
        shouldSaveRecord: true,
        isFirstRecord: false
      };
    }
    return {
      kind: "guest_victory_hook",
      deltaWpm: delta,
      ghostWpm: ghost.netWpm,
      ghostLabel: ghost.label,
      shouldSaveRecord: true,
      isFirstRecord: false
    };
  }
  return {
    kind: "ghost_won",
    deltaWpm: delta,
    ghostWpm: ghost.netWpm,
    ghostLabel: ghost.label,
    shouldSaveRecord: false,
    isFirstRecord: false
  };
}
