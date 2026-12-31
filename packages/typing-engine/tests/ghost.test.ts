import { describe, expect, it } from "vitest";
import {
  buildGhostFromKeystrokes,
  buildPacerGhost,
  sampleGhostCaretIndex,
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
});
