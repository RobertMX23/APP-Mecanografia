import { describe, expect, it } from "vitest";
import {
  CharStateCode,
  TypingSessionEngine,
  type ClockPort,
  type ContentCapsule,
  type KeyboardProfile,
  type KeystrokeEvent,
  type SessionSummaryDTO,
  type TelemetrySinkPort
} from "../src/index.js";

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

describe("packages/typing-engine — Matriz TDD de 9 casos borde (0 DOM)", () => {
  it("Caso 1: Tecla muerta (acento español 'á') entra en COMPOSING sin error y valida NFC", () => {
    const clock = new FakeClock();
    const engine = new TypingSessionEngine(clock);
    const capsule: ContentCapsule = {
      capsuleId: "cap-es-1",
      trackType: "positivo",
      language: "es",
      charsetMode: "unicode",
      validateNewlines: false,
      rawTextNfc: "a\u0301" // NFD intencional para validar normalización NFC -> "á"
    };

    engine.loadSession(capsule, ISO_ES_PROFILE, "flow", "s-1");

    const deadRes = engine.processKeyInput({
      physicalCode: "BracketLeft",
      key: "Dead",
      isComposing: false,
      isDeadKey: true,
      isPaste: false,
      timestampMs: clock.advance(100)
    });
    expect(deadRes.status).toBe("COMPOSING");
    expect(deadRes.nextCaretIndex).toBe(0);
    expect(deadRes.ignored).toBe(true);

    const composedRes = engine.processKeyInput({
      physicalCode: "KeyA",
      key: "á",
      isComposing: false,
      isDeadKey: false,
      isPaste: false,
      timestampMs: clock.advance(120)
    });
    expect(composedRes.status).toBe("COMPLETED");
    expect(composedRes.nextCaretIndex).toBe(1);
    expect(composedRes.newCharState).toBe(CharStateCode.CORRECT);
    expect(composedRes.event?.isDeadKeyComposed).toBe(true);
  });

  it("Caso 2: Tecla extra ISO (IntlBackslash '<') se valida y registra physicalCode", () => {
    const clock = new FakeClock();
    const engine = new TypingSessionEngine(clock);
    engine.loadSession(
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

    const res = engine.processKeyInput({
      physicalCode: "IntlBackslash",
      key: "<",
      isComposing: false,
      isDeadKey: false,
      isPaste: false,
      timestampMs: clock.advance(80)
    });
    expect(res.nextCaretIndex).toBe(1);
    expect(res.event?.physicalCode).toBe("IntlBackslash");
  });

  it("Caso 3: Modificadores puros (Shift, AltGraph, Control) son ignorados sin alterar IKI", () => {
    const clock = new FakeClock();
    const engine = new TypingSessionEngine(clock);
    engine.loadSession(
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

    const modRes = engine.processKeyInput({
      physicalCode: "ShiftLeft",
      key: "Shift",
      isComposing: false,
      isDeadKey: false,
      isPaste: false,
      timestampMs: clock.advance(50)
    });
    expect(modRes.ignored).toBe(true);
    expect(modRes.nextCaretIndex).toBe(0);
    expect(engine.getState().startedAtMs).toBeNull();
  });

  it("Caso 4 y 5: Backspace simple y Ctrl+Backspace retroceden y trazan corrección", () => {
    const clock = new FakeClock();
    const engine = new TypingSessionEngine(clock);
    engine.loadSession(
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
      engine.processKeyInput({
        physicalCode: `Key${ch.toUpperCase()}`,
        key: ch,
        isComposing: false,
        isDeadKey: false,
        isPaste: false,
        timestampMs: clock.advance(110)
      });
    }
    expect(engine.getState().caretIndex).toBe(3);

    const bs1 = engine.handleBackspace(false, clock.advance(90));
    expect(bs1.nextCaretIndex).toBe(2);
    expect(bs1.event?.isCorrection).toBe(true);

    const bsWord = engine.handleBackspace(true, clock.advance(90));
    expect(bsWord.nextCaretIndex).toBe(0);
    expect(engine.getState().charStates[0]).toBe(CharStateCode.PENDING);
  });

  it("Caso 6: Enter en Poesía/Código exige salto de línea cuando validateNewlines=true", () => {
    const clock = new FakeClock();
    const engine = new TypingSessionEngine(clock);
    engine.loadSession(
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

    engine.processKeyInput({
      physicalCode: "KeyA",
      key: "a",
      isComposing: false,
      isDeadKey: false,
      isPaste: false,
      timestampMs: clock.advance(100)
    });

    const enterRes = engine.processKeyInput({
      physicalCode: "Enter",
      key: "Enter",
      isComposing: false,
      isDeadKey: false,
      isPaste: false,
      timestampMs: clock.advance(120)
    });
    expect(enterRes.nextCaretIndex).toBe(2);
    expect(enterRes.newCharState).toBe(CharStateCode.CORRECT);
  });

  it("Caso 7: Delimitadores ASCII en JSON/Código y política strict disparan shake ante error", () => {
    const clock = new FakeClock();
    const engine = new TypingSessionEngine(clock);
    engine.loadSession(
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

    const badRes = engine.processKeyInput({
      physicalCode: "BracketLeft",
      key: "[",
      isComposing: false,
      isDeadKey: false,
      isPaste: false,
      timestampMs: clock.advance(100)
    });
    expect(badRes.triggerShake).toBe(true);
    expect(badRes.nextCaretIndex).toBe(0);

    const ok1 = engine.processKeyInput({
      physicalCode: "Quote",
      key: "{",
      isComposing: false,
      isDeadKey: false,
      isPaste: false,
      timestampMs: clock.advance(130)
    });
    expect(ok1.nextCaretIndex).toBe(1);
    expect(ok1.newCharState).toBe(CharStateCode.CORRECTED);
  });

  it("Caso 8: Intento de Copy-Paste en Modo Certificación invalida sesión (integrityScore=0)", () => {
    const clock = new FakeClock();
    const engine = new TypingSessionEngine(clock);
    engine.loadSession(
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

    const pasteRes = engine.processKeyInput({
      physicalCode: "KeyV",
      key: "v",
      isComposing: false,
      isDeadKey: false,
      isPaste: true,
      timestampMs: clock.advance(100)
    });
    expect(pasteRes.status).toBe("INVALIDATED");
    expect(pasteRes.triggerShake).toBe(true);

    const summary = engine.finalizeSession();
    expect(summary.integrityScore).toBe(0);
    expect(summary.isCertifiable).toBe(false);
  });

  it("Caso 9: Sesión completa offline calcula WPM/avancePct y encola sync en TelemetrySinkPort", () => {
    const clock = new FakeClock();
    const telemetry = new InMemoryTelemetry();
    const engine = new TypingSessionEngine(clock, telemetry);
    engine.loadSession(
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
      engine.processKeyInput({
        physicalCode: ch === " " ? "Space" : `Key${ch.toUpperCase()}`,
        key: ch,
        isComposing: false,
        isDeadKey: false,
        isPaste: false,
        timestampMs: clock.advance(delays[idx] ?? 120)
      });
    });

    const summary = engine.finalizeSession();
    expect(summary.avancePct).toBe(100);
    expect(summary.accuracyPct).toBe(100);
    expect(summary.grossWpm).toBeGreaterThan(0);
    expect(summary.isCertifiable).toBe(true);
    expect(telemetry.syncedSummary?.sessionId).toBe("sess-offline-1");
    expect(engine.getState().status).toBe("SYNCING");

    // BUG-01 regression: pulsar una tecla 15 segundos después no debe degradar netWpm
    const lateIgnored = engine.processKeyInput({
      physicalCode: "KeyA",
      key: "a",
      isComposing: false,
      isDeadKey: false,
      isPaste: false,
      timestampMs: clock.advance(15_000)
    });
    expect(lateIgnored.ignored).toBe(true);
    expect(lateIgnored.liveMetrics.netWpm).toBe(summary.netWpm);
  });

  it("Regresión BUG-005: Backspace conserva rastro histórico (CORRECTED ámbar), calcula CPM y bloquea retroceso en strict", () => {
    const clock = new FakeClock();
    const engine = new TypingSessionEngine(clock);
    engine.loadSession(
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

    // 1. Acierto en 'a'
    engine.processKeyInput({
      physicalCode: "KeyA",
      key: "a",
      isComposing: false,
      isDeadKey: false,
      isPaste: false,
      timestampMs: clock.advance(100)
    });
    // 2. Error en posición 1 (esperado 'b', teclea 'x')
    const errRes = engine.processKeyInput({
      physicalCode: "KeyX",
      key: "x",
      isComposing: false,
      isDeadKey: false,
      isPaste: false,
      timestampMs: clock.advance(120)
    });
    expect(errRes.newCharState).toBe(CharStateCode.ERROR);

    // 3. Backspace y corrección con 'b' -> DEBE quedar en CORRECTED (ámbar), nunca CORRECT (verde)
    engine.handleBackspace(false, clock.advance(90));
    const fixedRes = engine.processKeyInput({
      physicalCode: "KeyB",
      key: "b",
      isComposing: false,
      isDeadKey: false,
      isPaste: false,
      timestampMs: clock.advance(110)
    });
    expect(fixedRes.newCharState).toBe(CharStateCode.CORRECTED);
    expect(engine.getState().everErrored[1]).toBe(1);

    // 4. Terminar con 'c' y validar métricas estándar (CPM, correctedErrors, accuracyPct < 100)
    engine.processKeyInput({
      physicalCode: "KeyC",
      key: "c",
      isComposing: false,
      isDeadKey: false,
      isPaste: false,
      timestampMs: clock.advance(120)
    });
    const summary = engine.finalizeSession();
    expect(summary.correctedErrors).toBe(1);
    expect(summary.uncorrectedErrors).toBe(0);
    expect(summary.accuracyPct).toBeLessThan(100);
    expect(summary.cpm).toBeGreaterThan(0);

    // 5. En modo strict, Backspace queda bloqueado (ignored=true, triggerShake=true)
    engine.loadSession(
      {
        capsuleId: "cap-bug-005-strict",
        trackType: "certificacion",
        language: "es",
        charsetMode: "unicode",
        validateNewlines: false,
        rawTextNfc: "ab"
      },
      ISO_ES_PROFILE,
      "strict",
      "sess-bug-005-strict"
    );
    engine.processKeyInput({
      physicalCode: "KeyA",
      key: "a",
      isComposing: false,
      isDeadKey: false,
      isPaste: false,
      timestampMs: clock.advance(100)
    });
    const strictBs = engine.handleBackspace(false, clock.advance(90));
    expect(strictBs.ignored).toBe(true);
    expect(strictBs.triggerShake).toBe(true);
    expect(strictBs.nextCaretIndex).toBe(1);
  });

  it("Regresión BUG-010: múltiples errores en Modo Strict con 0% precisión reportan netWpm=0 y cpm=0", () => {
    const clock = new FakeClock();
    const engine = new TypingSessionEngine(clock);
    engine.loadSession(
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

    let last = engine.processKeyInput({
      physicalCode: "KeyL",
      key: "l", // minúscula en vez de 'L' mayúscula
      isComposing: false,
      isDeadKey: false,
      isPaste: false,
      timestampMs: clock.advance(100)
    });
    for (let i = 0; i < 10; i++) {
      last = engine.processKeyInput({
        physicalCode: "KeyL",
        key: "l",
        isComposing: false,
        isDeadKey: false,
        isPaste: false,
        timestampMs: clock.advance(60)
      });
    }

    expect(last.liveMetrics.accuracyPct).toBe(0);
    expect(last.liveMetrics.avancePct).toBe(0);
    expect(last.liveMetrics.netWpm).toBe(0);
    expect(last.liveMetrics.cpm).toBe(0);
  });
});
