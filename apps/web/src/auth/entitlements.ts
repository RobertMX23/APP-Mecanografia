/**
 * @adr ADR-0004 (v1.0.3 — RBAC / Entitlements & Metered Guest Trial)
 * @contract docs/arquitectura/diagramas/user-happy-path.md
 * Módulo centralizado de permisos por rol de usuario (0 acoplamiento al DOM).
 */

import type { TrackType } from "@app-mecanografia/content-packs";

export type UserRole = "guest" | "registered";

export type FeatureKey =
  | "next_capsule"
  | "repeat_capsule"
  | "custom_text"
  | "practice_errors"
  | "advanced_tracks";

export const GUEST_FREE_SESSION_LIMIT = 1;

const GUEST_OPEN_TRACKS = new Set<TrackType>(["fundamentos", "positivo"]);

export interface EntitlementDecision {
  readonly allowed: boolean;
  readonly reason: string | null;
}

export function isTrackAllowedForRole(role: UserRole, track: TrackType): boolean {
  if (role === "registered") return true;
  return GUEST_OPEN_TRACKS.has(track);
}

export function evaluateEntitlement(
  role: UserRole,
  feature: FeatureKey,
  guestSessionsCompleted: number
): EntitlementDecision {
  if (role === "registered") {
    return { allowed: true, reason: null };
  }

  switch (feature) {
    case "next_capsule":
    case "repeat_capsule":
      if (guestSessionsCompleted >= GUEST_FREE_SESSION_LIMIT) {
        return {
          allowed: false,
          reason:
            "Completaste tu cápsula de muestra gratuita. Crea una cuenta o inicia sesión gratis para seguir practicando, repetir ejercicios y guardar tu progreso."
        };
      }
      return { allowed: true, reason: null };

    case "custom_text":
      return {
        allowed: false,
        reason:
          "El modo Texto Personalizado está disponible con una cuenta gratuita. Inicia sesión para practicar tus propios textos o código."
      };

    case "practice_errors":
      return {
        allowed: false,
        reason:
          "El repaso adaptativo de teclas con error requiere una cuenta gratuita para guardar y reforzar tu perfil de errores."
      };

    case "advanced_tracks":
      return {
        allowed: false,
        reason:
          "Crea tu cuenta gratuita para desbloquear los tracks avanzados (Poesía, Correos, Código C/C++/Lisp y AI Agents)."
      };
  }
}
