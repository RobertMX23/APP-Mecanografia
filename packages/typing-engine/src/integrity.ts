/**
 * @adr ADR-0005
 * @contract docs/arquitectura/diagramas/seguridad-antifraude-iki.md
 * @nfr NFR-07 (integrity_score >= 0.85)
 */

import type { KeystrokeEvent } from "./types.js";

const MIN_HUMAN_IKI_MS = 15;

export interface IntegrityResult {
  readonly integrityScore: number;
  readonly isCertifiable: boolean;
}

export function evaluateIntegrity(
  keystrokes: readonly KeystrokeEvent[],
  hadIntegrityViolation: boolean
): IntegrityResult {
  if (hadIntegrityViolation) {
    return { integrityScore: 0, isCertifiable: false };
  }

  const intervals = keystrokes
    .filter((k) => !k.isCorrection)
    .slice(1)
    .map((k) => k.ikiMs);

  if (intervals.length < 3) {
    return { integrityScore: 1, isCertifiable: true };
  }

  const inhumanCount = intervals.filter((iki) => iki < MIN_HUMAN_IKI_MS).length;
  const inhumanRatio = inhumanCount / intervals.length;

  const mean = intervals.reduce((a, b) => a + b, 0) / intervals.length;
  const variance =
    intervals.reduce((acc, v) => acc + (v - mean) ** 2, 0) / intervals.length;
  const stdDev = Math.sqrt(variance);

  // Macros con intervalos artificialmente idénticos tienen stdDev casi 0
  const botPenalty = stdDev < 1.5 && intervals.length >= 8 ? 0.5 : 0;
  const rawScore = Math.max(0, Math.min(1, 1 - inhumanRatio - botPenalty));
  const integrityScore = Number(rawScore.toFixed(3));

  return {
    integrityScore,
    isCertifiable: integrityScore >= 0.85
  };
}
