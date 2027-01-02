import { describe, expect, it } from "vitest";
import {
  buildGhostFromKeystrokes,
  buildPacerGhost,
  evaluateGhostOutcome,
  sampleGhostCaretIndex,
  shouldUpdatePersonalRecord,
  type KeystrokeEvent
} from "../src/index.js";

describe("GhostTrack core (T-41 — 0 DOM, O(log N) sampler)", () => {
  it("graba keyframes monotónicos desde KeystrokeEvent[] y samplea en O(log N)", () => {
    const events: KeystrokeEvent[] = [
      { seqIdx: 0, timestampMs: 1000, ikiMs: 0, physicalCode: "KeyJ", expectedChar: "j", actualChar: "j", isCorrect: true, isDeadKeyComposed: false, caretIndex: 0 },
      { seqIdx: 1, timestampMs: 1200, ikiMs: 200, physicalCode: "KeyF", expectedChar: "f", actualChar: "x", isCorrect: false, isDeadKeyComposed: false, caretIndex: 1 },
      { seqIdx: 2, timestampMs: 1450, ikiMs: 250, physicalCode: "KeyF", expectedChar: "f", actualChar: "f", isCorrect: true, isDeadKeyComposed: false, caretIndex: 1 },
      { seqIdx: 3, timestampMs: 1700, ikiMs: 250, physicalCode: "Space", expectedChar: " ", actualChar: " ", isCorrect: true, isDeadKeyComposed: false, caretIndex: 2 }
    ];

    const ghost = buildGhostFromKeystrokes("seed-fund-01", 48.34, events);
    expect(ghost.netWpm).toBe(48.3);
    expect(ghost.keyframes).toEqual([
      { elapsedMs: 0, caretIndex: 0 },
      { elapsedMs: 0, caretIndex: 1 },
      { elapsedMs: 450, caretIndex: 2 },
      { elapsedMs: 700, caretIndex: 3 }
    ]);

    expect(sampleGhostCaretIndex(ghost, 0)).toBe(0);
    expect(sampleGhostCaretIndex(ghost, 200)).toBe(1);
    expect(sampleGhostCaretIndex(ghost, 450)).toBe(2);
    expect(sampleGhostCaretIndex(ghost, 9999)).toBe(3);
  });

  it("genera Ghost pacer constante a 60 WPM (200 ms por carácter)", () => {
    const pacer = buildPacerGhost("seed-fund-01", 10, 60);
    expect(pacer.label).toBe("Ghost 60 WPM");
    expect(sampleGhostCaretIndex(pacer, 0)).toBe(0);
    expect(sampleGhostCaretIndex(pacer, 200)).toBe(1);
    expect(sampleGhostCaretIndex(pacer, 1000)).toBe(5);
    expect(sampleGhostCaretIndex(pacer, 2500)).toBe(10);
  });

  it("evalúa los 4 estados del Ghost Hook (UX-09 / ADR-0004)", () => {
    const pacer = buildPacerGhost("seed-fund-01", 20, 45);

    const saved = evaluateGhostOutcome(51.4, 96.0, pacer, true);
    expect(saved?.kind).toBe("new_record_saved");
    expect(saved?.shouldSaveRecord).toBe(true);
    expect(saved?.deltaWpm).toBe(6.4);

    const guestWin = evaluateGhostOutcome(50.0, 95.0, pacer, false);
    expect(guestWin?.kind).toBe("guest_victory_hook");
    expect(guestWin?.shouldSaveRecord).toBe(true);
    expect(guestWin?.isFirstRecord).toBe(false);

    const lowAcc = evaluateGhostOutcome(52.0, 84.5, pacer, true);
    expect(lowAcc?.kind).toBe("speed_without_accuracy");
    expect(lowAcc?.shouldSaveRecord).toBe(false);

    const lost = evaluateGhostOutcome(39.2, 99.0, pacer, true);
    expect(lost?.kind).toBe("ghost_won");
    expect(lost?.deltaWpm).toBe(-5.8);
    expect(lost?.shouldSaveRecord).toBe(false);
  });

  it("BUG-022: guarda el 1er récord personal cuando ghost === null con netWpm > 0 y precisión >= 90%", () => {
    const firstAuth = evaluateGhostOutcome(28.3, 94.1, null, true);
    expect(firstAuth?.kind).toBe("new_record_saved");
    expect(firstAuth?.shouldSaveRecord).toBe(true);
    expect(firstAuth?.isFirstRecord).toBe(true);
    expect(firstAuth?.ghostWpm).toBe(0);
    expect(firstAuth?.deltaWpm).toBe(28.3);

    const firstGuest = evaluateGhostOutcome(22.0, 92.0, null, false);
    expect(firstGuest?.kind).toBe("guest_victory_hook");
    expect(firstGuest?.shouldSaveRecord).toBe(true);
    expect(firstGuest?.isFirstRecord).toBe(true);

    const firstLowAcc = evaluateGhostOutcome(30.0, 88.5, null, true);
    expect(firstLowAcc?.kind).toBe("speed_without_accuracy");
    expect(firstLowAcc?.shouldSaveRecord).toBe(false);
    expect(firstLowAcc?.isFirstRecord).toBe(true);

    expect(evaluateGhostOutcome(0, 100, null, true)).toBeNull();
  });

  it("Transición de estado completa: ciclo Guest (Intento 1 -> Intento 2) y mejora personal contra Pacer 60", () => {
    // 1. Guest Intento 1 (null -> 22 WPM @ 92%): guarda 1er récord local
    const g1 = evaluateGhostOutcome(22.0, 92.0, null, false);
    expect(g1?.isFirstRecord).toBe(true);
    expect(g1?.shouldSaveRecord).toBe(true);
    expect(shouldUpdatePersonalRecord(22.0, 92.0, null)).toBe(true);

    // 2. Guest Intento 2 (compite contra su 22 WPM y sube a 28 WPM @ 95%): consistente shouldSaveRecord=true
    const savedGuestGhost = buildPacerGhost("seed-fund-01", 20, 22);
    const g2 = evaluateGhostOutcome(28.0, 95.0, savedGuestGhost, false);
    expect(g2?.kind).toBe("guest_victory_hook");
    expect(g2?.isFirstRecord).toBe(false);
    expect(g2?.shouldSaveRecord).toBe(true);
    expect(shouldUpdatePersonalRecord(28.0, 95.0, 22.0)).toBe(true);

    // 3. Pacer 60 WPM teniendo récord personal 28 WPM: pierde vs Pacer 60, pero actualiza récord personal (40 > 28)
    const pacer60 = buildPacerGhost("seed-fund-01", 20, 60);
    const race = evaluateGhostOutcome(40.0, 95.0, pacer60, true);
    expect(race?.kind).toBe("ghost_won");
    expect(shouldUpdatePersonalRecord(40.0, 95.0, 28.0)).toBe(true);
    expect(shouldUpdatePersonalRecord(40.0, 85.0, 28.0)).toBe(false); // < 90% no guarda
    expect(shouldUpdatePersonalRecord(25.0, 99.0, 28.0)).toBe(false); // no supera 28 WPM
  });
});
