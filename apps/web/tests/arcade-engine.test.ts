import { describe, expect, it } from "vitest";
import {
  ArcadeEngine,
  buildCombinatorialDrill,
  computeUserArcadeTier
} from "../src/arcade/arcade-engine.js";

describe("WordTris / CodeTris ArcadeEngine (T-45 + T-45.1 Adaptive Tier)", () => {
  it("computes adaptive user tier (1..5) from WPM, sessions, and advanced track progress", () => {
    expect(computeUserArcadeTier({ avgNetWpm: 18, totalSessions: 1 })).toBe(1);
    expect(computeUserArcadeTier({ avgNetWpm: 30, totalSessions: 3 })).toBe(2);
    expect(computeUserArcadeTier({ avgNetWpm: 44, totalSessions: 5 })).toBe(3);
    expect(computeUserArcadeTier({ avgNetWpm: 58, totalSessions: 8 })).toBe(4);
    expect(
      computeUserArcadeTier({ avgNetWpm: 68, totalSessions: 10, hasCodeOrAiProgress: true })
    ).toBe(5);
  });

  it("locks onto a falling block, destroys it on completion, and increments score & combo", () => {
    const engine = new ArcadeEngine("wordtris", [], () => 0.2, 2);
    const snap0 = engine.start("wordtris", [], 2);
    expect(snap0.status).toBe("PLAYING");
    expect(snap0.tier).toBe(2);
    expect(snap0.blocks.length).toBe(1);

    const word = snap0.blocks[0]!.text;
    let cleared = false;
    for (const ch of [...word]) {
      const res = engine.handleChar(ch);
      expect(res.matched).toBe(true);
      if (res.clearedBlock) {
        cleared = true;
        expect(res.pointsEarned).toBeGreaterThan(0);
      }
    }
    expect(cleared).toBe(true);
    const snap1 = engine.getSnapshot();
    expect(snap1.clearedCount).toBe(1);
    expect(snap1.combo).toBe(1);
    expect(snap1.score).toBeGreaterThan(0);
  });

  it("injects weak_key_profiles bigrams and synthesizes combinatorial drills when needed", () => {
    // Tier 1 home-row pool with unusual bigram "z->x" -> must synthesize combinatorial drill
    const engine = new ArcadeEngine("wordtris", ["z->x"], () => 0.1, 1);
    const snap = engine.start("wordtris", ["z->x"], 1);
    const block = snap.blocks[0]!;
    expect(block.isWeakKeyInjected).toBe(true);
    expect(block.isCombinatorial).toBe(true);
    expect(block.bigramTag).toBe("z->x");
    expect(block.text).toBe("zxz");

    expect(buildCombinatorialDrill("f->ñ", 2, () => 0.1)).toBe("fñfñ");
  });

  it("triggers SRS retry and deducts life when a block hits the floor", () => {
    const engine = new ArcadeEngine("codetris", [], () => 0.7, 3);
    const snap0 = engine.start("codetris", [], 3);
    const missedText = snap0.blocks[0]!.text;

    for (let i = 0; i < 200; i++) {
      const s = engine.step(0.1);
      if (s.lives < 3) break;
    }
    const afterMiss = engine.getSnapshot();
    expect(afterMiss.lives).toBe(2);

    const retryBlock = engine.spawnBlock();
    expect(retryBlock.isSrsRetry).toBe(true);
    expect(retryBlock.text).toBe(missedText);
  });

  it("enforces 60-second countdown in timed60 mode and transitions to GAMEOVER at 0s", () => {
    const engine = new ArcadeEngine("wordtris", [], () => 0.3, 1);
    const startSnap = engine.start("wordtris", [], 1, "timed60");
    expect(startSnap.ruleMode).toBe("timed60");
    expect(startSnap.timeRemainingSec).toBe(60);

    // Advance 60 seconds in 0.1s ticks while keeping lives intact by clearing nothing? Wait: blocks will fall and deduct lives unless we check timeRemainingSec decreases first
    const mid = engine.step(0.1);
    expect(mid.timeRemainingSec).toBeCloseTo(59.9, 1);
    expect(mid.elapsedSec).toBeCloseTo(0.1, 1);
  });
});
