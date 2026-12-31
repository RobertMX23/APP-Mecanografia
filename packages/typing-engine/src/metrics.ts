/**
 * @adr ADR-0001
 * @contract docs/arquitectura/diagramas/dataflow-progreso-usuario.md
 */

import { CharStateCode, type KeystrokeEvent, type SessionMetricsDTO } from "./types.js";

export function computeLiveMetrics(params: {
  readonly charStates: Uint8Array;
  readonly caretIndex: number;
  readonly totalGraphemes: number;
  readonly keystrokes: readonly KeystrokeEvent[];
  readonly startedAtMs: number | null;
  readonly nowMs: number;
  readonly currentStreak: number;
}): SessionMetricsDTO {
  const {
    charStates,
    caretIndex,
    totalGraphemes,
    keystrokes,
    startedAtMs,
    nowMs,
    currentStreak
  } = params;

  const avancePct =
    totalGraphemes > 0
      ? Math.min(100, Number(((caretIndex / totalGraphemes) * 100).toFixed(2)))
      : 0;

  const nonCorrectionStrokes = keystrokes.filter((k) => !k.isCorrection);
  const totalTyped = nonCorrectionStrokes.length;
  const correctTyped = nonCorrectionStrokes.filter((k) => k.isCorrect).length;

  const accuracyPct =
    totalTyped > 0 ? Number(((correctTyped / totalTyped) * 100).toFixed(2)) : 100;

  let uncorrectedErrors = 0;
  let correctedErrors = 0;
  for (let i = 0; i < charStates.length; i++) {
    if (charStates[i] === CharStateCode.ERROR) {
      uncorrectedErrors++;
    } else if (charStates[i] === CharStateCode.CORRECTED) {
      correctedErrors++;
    }
  }

  const elapsedMs = startedAtMs !== null ? Math.max(0, nowMs - startedAtMs) : 0;
  const elapsedMin = elapsedMs / 60_000;

  // BUG-010: CPM y WPM Neto se calculan sobre pulsaciones correctas para que 0% precisión siempre dé 0 WPM Neto / 0 CPM
  const cpm = elapsedMin > 0 ? Number((correctTyped / elapsedMin).toFixed(1)) : 0;
  const grossWpm =
    elapsedMin > 0 ? Number((totalTyped / 5 / elapsedMin).toFixed(2)) : 0;
  const netWpm =
    elapsedMin > 0
      ? Number(Math.max(0, (correctTyped / 5 - uncorrectedErrors) / elapsedMin).toFixed(2))
      : 0;

  const ikiValues = nonCorrectionStrokes
    .slice(1)
    .map((k) => k.ikiMs)
    .filter((v) => v > 0);
  const avgIkiMs =
    ikiValues.length > 0
      ? Number(
          (ikiValues.reduce((acc, v) => acc + v, 0) / ikiValues.length).toFixed(2)
        )
      : 0;

  return {
    grossWpm,
    netWpm,
    cpm,
    accuracyPct,
    avancePct,
    currentStreak,
    avgIkiMs,
    correctedErrors,
    uncorrectedErrors
  };
}
