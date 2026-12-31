import { describe, expect, it } from "vitest";
import { ArcadeEngine } from "../src/arcade/arcade-engine.js";

describe("WordTris / CodeTris ArcadeEngine (T-45)", () => {
  it("locks onto a falling block, destroys it on completion, and increments score & combo", () => {
    const engine = new ArcadeEngine("wordtris", [], () => 0.2);
    const snap0 = engine.start("wordtris", []);
    expect(snap0.status).toBe("PLAYING");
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

  it("injects weak_key_profiles bigrams into falling blocks", () => {
    // randomFn = 0.1 ensures weak-key branch (< 0.55) always triggers
    const engine = new ArcadeEngine("wordtris", ["ñ->a"], () => 0.1);
    const snap = engine.start("wordtris", ["ñ->a"]);
    const block = snap.blocks[0]!;
    expect(block.isWeakKeyInjected).toBe(true);
    expect(block.bigramTag).toBe("ñ->a");
    expect(block.text.toLowerCase()).toMatch(/[ña]/);
  });

  it("triggers SRS retry and deducts life when a block hits the floor", () => {
    const engine = new ArcadeEngine("codetris", [], () => 0.7);
    const snap0 = engine.start("codetris", []);
    const missedText = snap0.blocks[0]!.text;

    // Advance time until the block crosses yNorm >= 1.0
    for (let i = 0; i < 200; i++) {
      const s = engine.step(0.1);
      if (s.lives < 3) break;
    }
    const afterMiss = engine.getSnapshot();
    expect(afterMiss.lives).toBe(2);

    // Next spawned block MUST be the SRS retry of missedText
    const retryBlock = engine.spawnBlock();
    expect(retryBlock.isSrsRetry).toBe(true);
    expect(retryBlock.text).toBe(missedText);
  });
});
