import { describe, expect, it } from "vitest";
import type { SeedContentCapsule } from "@app-mecanografia/content-packs";
import {
  resolveNextRecommendedCapsule,
  resolvePracticeNavigationAction
} from "../src/utils/practice-navigation.js";

const MOCK_CATALOG: readonly SeedContentCapsule[] = [
  {
    capsuleId: "cap-fund-1",
    title: "Fundamentos 1",
    trackType: "fundamentos",
    language: "es",
    charsetMode: "unicode",
    difficultyLevel: 1,
    validateNewlines: false,
    rawTextNfc: "jjj fff",
    graphemeCount: 7,
    sourceType: "seed"
  },
  {
    capsuleId: "cap-fund-2",
    title: "Fundamentos 2",
    trackType: "fundamentos",
    language: "es",
    charsetMode: "unicode",
    difficultyLevel: 2,
    validateNewlines: false,
    rawTextNfc: "kkk ddd",
    graphemeCount: 7,
    sourceType: "seed"
  },
  {
    capsuleId: "cap-code-1",
    title: "Código C++",
    trackType: "codigo",
    language: "cpp",
    charsetMode: "ascii",
    difficultyLevel: 5,
    validateNewlines: true,
    rawTextNfc: "int main() {}",
    graphemeCount: 13,
    sourceType: "seed"
  }
];

describe("apps/web practice-navigation (Material Design 3 State Restoration)", () => {
  it("limpia Post-Task Receipt y carga siguiente recomendado cuando COMPLETED / hasLastSummary", () => {
    expect(
      resolvePracticeNavigationAction({
        targetView: "practica",
        practiceStatus: "COMPLETED",
        hasLastSummary: true,
        hasActiveChallenge: false
      })
    ).toBe("load_next_recommended");

    expect(
      resolvePracticeNavigationAction({
        targetView: "practica",
        practiceStatus: "READY",
        hasLastSummary: true,
        hasActiveChallenge: false
      })
    ).toBe("load_next_recommended");
  });

  it("preserva avance cuando el usuario está a mitad de ejercicio (TYPING) o en examen oficial", () => {
    expect(
      resolvePracticeNavigationAction({
        targetView: "practica",
        practiceStatus: "TYPING",
        hasLastSummary: false,
        hasActiveChallenge: false
      })
    ).toBe("preserve_in_progress");

    expect(
      resolvePracticeNavigationAction({
        targetView: "practica",
        practiceStatus: "COMPLETED",
        hasLastSummary: true,
        hasActiveChallenge: true
      })
    ).toBe("switch_only");

    expect(
      resolvePracticeNavigationAction({
        targetView: "inicio",
        practiceStatus: "COMPLETED",
        hasLastSummary: true,
        hasActiveChallenge: false
      })
    ).toBe("switch_only");
  });

  it("elige el siguiente ejercicio pendiente respetando RBAC y nunca devuelve undefined al completar 100%", () => {
    const res1 = resolveNextRecommendedCapsule(
      MOCK_CATALOG,
      new Set(["cap-fund-1"]),
      () => true,
      MOCK_CATALOG[0]!
    );
    expect(res1.reason).toBe("next_in_program");
    expect(res1.capsule.capsuleId).toBe("cap-fund-2");

    // Guest solo puede acceder a fundamentos: si completó fundamentos 1 y 2, no salta a código bloqueado
    const resGuestDone = resolveNextRecommendedCapsule(
      MOCK_CATALOG,
      new Set(["cap-fund-1", "cap-fund-2"]),
      (track) => track === "fundamentos",
      MOCK_CATALOG[1]!
    );
    expect(resGuestDone.reason).toBe("all_completed");
    expect(resGuestDone.capsule.capsuleId).toBe("cap-fund-2");

    // Usuario registrado con 100% completado: fallback seguro sin undefined
    const resAllDone = resolveNextRecommendedCapsule(
      MOCK_CATALOG,
      new Set(["cap-fund-1", "cap-fund-2", "cap-code-1"]),
      () => true,
      MOCK_CATALOG[2]!
    );
    expect(resAllDone.reason).toBe("all_completed");
    expect(resAllDone.capsule.capsuleId).toBe("cap-code-1");
  });
});
