import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import {
  CharStateCode,
  TypingSessionEngine,
  type ClockPort,
  type ContentCapsule,
  type ErrorPolicy,
  type KeyboardProfile,
  type KeyInputDTO,
  type KeystrokeEvent,
  type SessionSummaryDTO,
  type TelemetrySinkPort
} from "@app-mecanografia/typing-engine";
import {
  WasmSessionControllerAdapter,
  type RawWasmTypingEngine
} from "../src/adapter.js";

const require = createRequire(import.meta.url);
const wasmPkg = require("../pkg-node/typing_engine_wasm.js") as {
  WasmTypingSessionEngine: new () => RawWasmTypingEngine;
};

class FakeClock implements ClockPort {
  private currentMs = 1000;
  public nowMs(): number {
    return this.currentMs;
  }
  public advance(ms: number): number {
    this.currentMs += ms;
    return this.currentMs;
  }
}

class InMemoryTelemetry implements TelemetrySinkPort {
  public readonly events: KeystrokeEvent[] = [];
  public syncedSummary: SessionSummaryDTO | null = null;

  public recordKeystroke(event: KeystrokeEvent): void {
    this.events.push(event);
  }
  public enqueueSessionSync(summary: SessionSummaryDTO): void {
    this.syncedSummary = summary;
  }
}

const ISO_ES_PROFILE: KeyboardProfile = {
  physical: "ISO",
  layoutId: "es-LA-qwerty",
  charsetMode: "unicode"
};

/**
 * Lockstep harness: drives TypeScript engine and Rust/WASM engine with identical
 * inputs and asserts 100% bit-for-bit DTO parity at every step.
 */
function createDualHarness() {
  const tsClock = new FakeClock();
  const wasmClock = new FakeClock();
  const tsTel = new InMemoryTelemetry();
  const wasmTel = new InMemoryTelemetry();

  const ts = new TypingSessionEngine(tsClock, tsTel);
  const wasm = new WasmSessionControllerAdapter(
    new wasmPkg.WasmTypingSessionEngine(),
    wasmClock,
    wasmTel
  );

  return {
    load(
      capsule: ContentCapsule,
      profile: KeyboardProfile,
      policy: ErrorPolicy,
      sessionId = "sess-parity"
    ) {
      const sTs = ts.loadSession(capsule, profile, policy, sessionId);
      const sWasm = wasm.loadSession(capsule, profile, policy, sessionId);
      expect(sWasm).toEqual(sTs);
      return { sTs, sWasm };
    },
    key(deltaMs: number, input: Omit<KeyInputDTO, "timestampMs">) {
      const tTs = tsClock.advance(deltaMs);
      const tWasm = wasmClock.advance(deltaMs);
      const rTs = ts.processKeyInput({ ...input, timestampMs: tTs });
      const rWasm = wasm.processKeyInput({ ...input, timestampMs: tWasm });
      expect(rWasm).toEqual(rTs);
      return { rTs, rWasm };
    },
    backspace(deleteWord: boolean, deltaMs: number) {
      const tTs = tsClock.advance(deltaMs);
      const tWasm = wasmClock.advance(deltaMs);
      const rTs = ts.handleBackspace(deleteWord, tTs);
      const rWasm = wasm.handleBackspace(deleteWord, tWasm);
      expect(rWasm).toEqual(rTs);
      return { rTs, rWasm };
    },
    finalize() {
      const sumTs = ts.finalizeSession();
      const sumWasm = wasm.finalizeSession();
      expect(sumWasm).toEqual(sumTs);
      expect(wasmTel.syncedSummary).toEqual(tsTel.syncedSummary);
      expect(wasmTel.events).toEqual(tsTel.events);
      return { sumTs, sumWasm };
    },
    assertStateParity() {
      expect(wasm.getState()).toEqual(ts.getState());
    },
    ts,
    wasm,
    tsTel,
    wasmTel
  };
}

describe("T-47: Paridad 100% Rust/WASM vs TypeScript (9 casos borde + regresiones + benchmark < 16 ms)", () => {
  it("Caso 1 (WASM): Tecla muerta (acento español 'á') entra en COMPOSING y valida NFC", () => {
    const h = createDualHarness();
    h.load(
      {
        capsuleId: "cap-es-1",
        trackType: "positivo",
        language: "es",
        charsetMode: "unicode",
        validateNewlines: false,
        rawTextNfc: "a\u0301"
      },
      ISO_ES_PROFILE,
      "flow",
      "s-1"
    );

    const { rWasm: deadRes } = h.key(100, {
      physicalCode: "BracketLeft",
      key: "Dead",
      isComposing: false,
      isDeadKey: true,
      isPaste: false
    });
    expect(deadRes.status).toBe("COMPOSING");
    expect(deadRes.ignored).toBe(true);

    const { rWasm: composedRes } = h.key(120, {
      physicalCode: "KeyA",
      key: "á",
      isComposing: false,
      isDeadKey: false,
      isPaste: false
    });
    expect(composedRes.status).toBe("COMPLETED");
    expect(composedRes.newCharState).toBe(CharStateCode.CORRECT);
    expect(composedRes.event?.isDeadKeyComposed).toBe(true);
    h.assertStateParity();
  });

  it("Caso 2 (WASM): Tecla extra ISO (IntlBackslash '<') se valida y registra physicalCode", () => {
    const h = createDualHarness();
    h.load(
      {
        capsuleId: "cap-iso",
        trackType: "codigo",
        language: "en",
        charsetMode: "ascii",
        validateNewlines: false,
        rawTextNfc: "<>"
      },
      ISO_ES_PROFILE,
      "strict"
    );

    const { rWasm } = h.key(80, {
      physicalCode: "IntlBackslash",
      key: "<",
      isComposing: false,
      isDeadKey: false,
      isPaste: false
    });
    expect(rWasm.nextCaretIndex).toBe(1);
    expect(rWasm.event?.physicalCode).toBe("IntlBackslash");
    h.assertStateParity();
  });

  it("Caso 3 (WASM): Modificadores puros (Shift, AltGraph, Control) son ignorados sin alterar IKI", () => {
    const h = createDualHarness();
    h.load(
      {
        capsuleId: "cap-mod",
        trackType: "fundamentos",
        language: "es",
        charsetMode: "unicode",
        validateNewlines: false,
        rawTextNfc: "A"
      },
      ISO_ES_PROFILE,
      "flow"
    );

    const { rWasm } = h.key(50, {
      physicalCode: "ShiftLeft",
      key: "Shift",
      isComposing: false,
      isDeadKey: false,
      isPaste: false
    });
    expect(rWasm.ignored).toBe(true);
    expect(h.wasm.getState().startedAtMs).toBeNull();
    h.assertStateParity();
  });

  it("Caso 4 y 5 (WASM): Backspace simple y Ctrl+Backspace retroceden y trazan corrección", () => {
    const h = createDualHarness();
    h.load(
      {
        capsuleId: "cap-bs",
        trackType: "fundamentos",
        language: "es",
        charsetMode: "unicode",
        validateNewlines: false,
        rawTextNfc: "hola mundo"
      },
      ISO_ES_PROFILE,
      "flow"
    );

    for (const ch of ["h", "o", "x"]) {
      h.key(110, {
        physicalCode: `Key${ch.toUpperCase()}`,
        key: ch,
        isComposing: false,
        isDeadKey: false,
        isPaste: false
      });
    }

    const { rWasm: bs1 } = h.backspace(false, 90);
    expect(bs1.nextCaretIndex).toBe(2);
    expect(bs1.event?.isCorrection).toBe(true);

    const { rWasm: bsWord } = h.backspace(true, 90);
    expect(bsWord.nextCaretIndex).toBe(0);
    expect(h.wasm.getState().charStates[0]).toBe(CharStateCode.PENDING);
    h.assertStateParity();
  });

  it("Caso 6 (WASM): Enter en Poesía/Código exige salto de línea cuando validateNewlines=true", () => {
    const h = createDualHarness();
    h.load(
      {
        capsuleId: "cap-poem",
        trackType: "poesia",
        language: "es",
        charsetMode: "unicode",
        validateNewlines: true,
        rawTextNfc: "a\nb"
      },
      ISO_ES_PROFILE,
      "strict"
    );

    h.key(100, {
      physicalCode: "KeyA",
      key: "a",
      isComposing: false,
      isDeadKey: false,
      isPaste: false
    });
    const { rWasm } = h.key(120, {
      physicalCode: "Enter",
      key: "Enter",
      isComposing: false,
      isDeadKey: false,
      isPaste: false
    });
    expect(rWasm.nextCaretIndex).toBe(2);
    expect(rWasm.newCharState).toBe(CharStateCode.CORRECT);
    h.assertStateParity();
  });

  it("Caso 7 (WASM): Delimitadores ASCII en JSON/Código y política strict disparan shake ante error", () => {
    const h = createDualHarness();
    h.load(
      {
        capsuleId: "cap-json",
        trackType: "ai_agents",
        language: "en",
        charsetMode: "ascii",
        validateNewlines: false,
        rawTextNfc: "{}"
      },
      ISO_ES_PROFILE,
      "strict"
    );

    const { rWasm: badRes } = h.key(100, {
      physicalCode: "BracketLeft",
      key: "[",
      isComposing: false,
      isDeadKey: false,
      isPaste: false
    });
    expect(badRes.triggerShake).toBe(true);
    expect(badRes.nextCaretIndex).toBe(0);

    const { rWasm: ok1 } = h.key(130, {
      physicalCode: "Quote",
      key: "{",
      isComposing: false,
      isDeadKey: false,
      isPaste: false
    });
    expect(ok1.nextCaretIndex).toBe(1);
    expect(ok1.newCharState).toBe(CharStateCode.CORRECTED);
    h.assertStateParity();
  });

  it("Caso 8 (WASM): Intento de Copy-Paste en Modo Certificación invalida sesión (integrityScore=0)", () => {
    const h = createDualHarness();
    h.load(
      {
        capsuleId: "cap-cert",
        trackType: "certificacion",
        language: "es",
        charsetMode: "unicode",
        validateNewlines: false,
        rawTextNfc: "cert"
      },
      ISO_ES_PROFILE,
      "strict"
    );

    const { rWasm } = h.key(100, {
      physicalCode: "KeyV",
      key: "v",
      isComposing: false,
      isDeadKey: false,
      isPaste: true
    });
    expect(rWasm.status).toBe("INVALIDATED");
    const { sumWasm } = h.finalize();
    expect(sumWasm.integrityScore).toBe(0);
    expect(sumWasm.isCertifiable).toBe(false);
    h.assertStateParity();
  });

  it("Caso 9 (WASM): Sesión completa offline calcula WPM/avancePct y encola sync en TelemetrySinkPort", () => {
    const h = createDualHarness();
    h.load(
      {
        capsuleId: "cap-jjj",
        trackType: "fundamentos",
        language: "es",
        charsetMode: "unicode",
        validateNewlines: false,
        rawTextNfc: "jjj k"
      },
      ISO_ES_PROFILE,
      "flow",
      "sess-offline-1"
    );

    const delays = [100, 140, 115, 160, 125];
    const chars = ["j", "j", "j", " ", "k"];
    chars.forEach((ch, idx) => {
      h.key(delays[idx] ?? 120, {
        physicalCode: ch === " " ? "Space" : `Key${ch.toUpperCase()}`,
        key: ch,
        isComposing: false,
        isDeadKey: false,
        isPaste: false
      });
    });

    const { sumWasm } = h.finalize();
    expect(sumWasm.avancePct).toBe(100);
    expect(sumWasm.accuracyPct).toBe(100);
    expect(sumWasm.isCertifiable).toBe(true);
    expect(h.wasm.getState().status).toBe("SYNCING");

    const { rWasm: lateIgnored } = h.key(15_000, {
      physicalCode: "KeyA",
      key: "a",
      isComposing: false,
      isDeadKey: false,
      isPaste: false
    });
    expect(lateIgnored.ignored).toBe(true);
    expect(lateIgnored.liveMetrics.netWpm).toBe(sumWasm.netWpm);
    h.assertStateParity();
  });

  it("Regresiones BUG-005 y BUG-010 (WASM): everErrored ámbar, bloqueo Backspace strict y 0% precisión -> 0 netWpm/cpm", () => {
    const h = createDualHarness();
    h.load(
      {
        capsuleId: "cap-bug-005",
        trackType: "fundamentos",
        language: "es",
        charsetMode: "unicode",
        validateNewlines: false,
        rawTextNfc: "abc"
      },
      ISO_ES_PROFILE,
      "flow",
      "sess-bug-005"
    );

    h.key(100, { physicalCode: "KeyA", key: "a", isComposing: false, isDeadKey: false, isPaste: false });
    h.key(120, { physicalCode: "KeyX", key: "x", isComposing: false, isDeadKey: false, isPaste: false });
    h.backspace(false, 90);
    const { rWasm: fixed } = h.key(110, {
      physicalCode: "KeyB",
      key: "b",
      isComposing: false,
      isDeadKey: false,
      isPaste: false
    });
    expect(fixed.newCharState).toBe(CharStateCode.CORRECTED);
    h.key(120, { physicalCode: "KeyC", key: "c", isComposing: false, isDeadKey: false, isPaste: false });
    const { sumWasm } = h.finalize();
    expect(sumWasm.correctedErrors).toBe(1);
    expect(sumWasm.cpm).toBeGreaterThan(0);

    // BUG-010 strict 0% accuracy
    h.load(
      {
        capsuleId: "cap-bug-010",
        trackType: "positivo",
        language: "es",
        charsetMode: "unicode",
        validateNewlines: false,
        rawTextNfc: "La velocidad"
      },
      ISO_ES_PROFILE,
      "strict",
      "sess-bug-010"
    );
    let last = h.key(100, { physicalCode: "KeyL", key: "l", isComposing: false, isDeadKey: false, isPaste: false }).rWasm;
    for (let i = 0; i < 10; i++) {
      last = h.key(60, { physicalCode: "KeyL", key: "l", isComposing: false, isDeadKey: false, isPaste: false }).rWasm;
    }
    expect(last.liveMetrics.accuracyPct).toBe(0);
    expect(last.liveMetrics.netWpm).toBe(0);
    expect(last.liveMetrics.cpm).toBe(0);
    h.assertStateParity();
  });

  it("Benchmark NFR-01 (WASM): 500 pulsaciones a 120 WPM simulados ejecutan con P99 < 16 ms", () => {
    const clock = new FakeClock();
    const wasm = new WasmSessionControllerAdapter(
      new wasmPkg.WasmTypingSessionEngine(),
      clock
    );
    const text = "la arquitectura hexagonal en rust y webassembly mantiene latencia determinista ".repeat(7).slice(0, 500);
    wasm.loadSession(
      {
        capsuleId: "cap-bench",
        trackType: "positivo",
        language: "es",
        charsetMode: "unicode",
        validateNewlines: false,
        rawTextNfc: text
      },
      ISO_ES_PROFILE,
      "flow",
      "sess-bench-500"
    );

    const samplesMs: number[] = [];
    for (const ch of [...text]) {
      const t0 = performance.now();
      wasm.processKeyInput({
        physicalCode: ch === " " ? "Space" : "KeyA",
        key: ch,
        isComposing: false,
        isDeadKey: false,
        isPaste: false,
        timestampMs: clock.advance(100)
      });
      samplesMs.push(performance.now() - t0);
    }

    samplesMs.sort((a, b) => a - b);
    const p99 = samplesMs[Math.floor(samplesMs.length * 0.99)] ?? 0;
    const avg = samplesMs.reduce((a, b) => a + b, 0) / samplesMs.length;
    expect(p99).toBeLessThan(16);
    expect(avg).toBeLessThan(5);
    const summary = wasm.finalizeSession();
    expect(summary.avancePct).toBe(100);
    expect(summary.accuracyPct).toBe(100);
  });
});
