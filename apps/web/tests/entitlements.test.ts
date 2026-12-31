import { describe, expect, it } from "vitest";
import {
  evaluateEntitlement,
  GUEST_FREE_SESSION_LIMIT,
  isTrackAllowedForRole
} from "../src/auth/entitlements.js";

describe("apps/web — RBAC / Entitlements & Metered Guest Trial (ADR-0004 v1.0.3)", () => {
  it("permite a guest la muestra inicial pero bloquea next_capsule y repeat_capsule al completar el límite", () => {
    expect(GUEST_FREE_SESSION_LIMIT).toBe(1);
    expect(evaluateEntitlement("guest", "next_capsule", 0).allowed).toBe(true);
    expect(evaluateEntitlement("guest", "repeat_capsule", 0).allowed).toBe(true);

    const blockedNext = evaluateEntitlement("guest", "next_capsule", 1);
    expect(blockedNext.allowed).toBe(false);
    expect(blockedNext.reason).toContain("muestra gratuita");

    const blockedRepeat = evaluateEntitlement("guest", "repeat_capsule", 1);
    expect(blockedRepeat.allowed).toBe(false);
    expect(blockedRepeat.reason).toContain("muestra gratuita");
  });

  it("bloquea custom_text, practice_errors y tracks avanzados para guest", () => {
    expect(evaluateEntitlement("guest", "custom_text", 0).allowed).toBe(false);
    expect(evaluateEntitlement("guest", "practice_errors", 0).allowed).toBe(false);
    expect(isTrackAllowedForRole("guest", "fundamentos")).toBe(true);
    expect(isTrackAllowedForRole("guest", "positivo")).toBe(true);
    expect(isTrackAllowedForRole("guest", "codigo")).toBe(false);
    expect(isTrackAllowedForRole("guest", "ai_agents")).toBe(false);
    expect(isTrackAllowedForRole("guest", "poesia")).toBe(false);
  });

  it("desbloquea todas las capacidades y tracks para usuarios registered", () => {
    expect(evaluateEntitlement("registered", "next_capsule", 10).allowed).toBe(true);
    expect(evaluateEntitlement("registered", "custom_text", 0).allowed).toBe(true);
    expect(evaluateEntitlement("registered", "practice_errors", 0).allowed).toBe(true);
    expect(isTrackAllowedForRole("registered", "codigo")).toBe(true);
    expect(isTrackAllowedForRole("registered", "ai_agents")).toBe(true);
  });
});
