/**
 * @adr ADR-0002
 * @contract docs/arquitectura/estandar-ui-ux.md (Navegación y State Restoration — Material Design 3)
 * Lógica pura (0 DOM) para navegación hacia Práctica y recomendación del próximo ejercicio del programa.
 */

import type { SeedContentCapsule } from "@app-mecanografia/content-packs";
import type { SessionStatus, TrackType } from "@app-mecanografia/typing-engine";

export type PracticeNavAction =
  | "load_next_recommended"
  | "preserve_in_progress"
  | "switch_only";

export interface PracticeNavInput {
  readonly targetView: string;
  readonly practiceStatus: SessionStatus;
  readonly hasLastSummary: boolean;
  readonly hasActiveChallenge: boolean;
}

export interface NextRecommendedCapsuleResult {
  readonly capsule: SeedContentCapsule;
  readonly reason: "next_in_program" | "all_completed";
}

/**
 * Regla Material Design 3 (State Restoration vs. Fresh Task):
 * - Si la sesión anterior ya terminó (Post-Task Receipt abierto) y no hay examen oficial activo,
 *   al re-entrar a "practica" se cierra el recibo y se carga el siguiente ejercicio sugerido en READY.
 * - Si el usuario está a mitad de una cápsula (TYPING), se preserva su avance.
 */
export function resolvePracticeNavigationAction(
  input: PracticeNavInput
): PracticeNavAction {
  if (input.targetView !== "practica") {
    return "switch_only";
  }
  if (input.hasActiveChallenge) {
    return "switch_only";
  }
  if (input.hasLastSummary || input.practiceStatus === "COMPLETED") {
    return "load_next_recommended";
  }
  if (input.practiceStatus === "TYPING") {
    return "preserve_in_progress";
  }
  return "switch_only";
}

/**
 * Selecciona la próxima cápsula no completada del catálogo respetando orden pedagógico y RBAC.
 * Nunca devuelve undefined: si todo el catálogo permitido ya fue completado, retorna fallbackCapsule.
 */
export function resolveNextRecommendedCapsule(
  catalog: readonly SeedContentCapsule[],
  completedIds: ReadonlySet<string>,
  isTrackAllowed: (track: TrackType) => boolean,
  fallbackCapsule: SeedContentCapsule
): NextRecommendedCapsuleResult {
  const allowed = catalog.filter((cap) => isTrackAllowed(cap.trackType));
  const nextPending = allowed.find((cap) => !completedIds.has(cap.capsuleId));
  if (nextPending) {
    return {
      capsule: nextPending,
      reason: "next_in_program"
    };
  }
  return {
    capsule: fallbackCapsule,
    reason: "all_completed"
  };
}
