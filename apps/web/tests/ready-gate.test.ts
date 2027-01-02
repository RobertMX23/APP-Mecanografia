import { describe, expect, it } from "vitest";
import {
  advanceReadyGateCountdown,
  cancelReadyGateCountdown,
  createInitialReadyGate,
  resolveReadyGateKey,
  startReadyGateCountdown
} from "../src/utils/ready-gate.js";

describe("apps/web ready-gate (Pre-Start Keyboard-First + Countdown 3-2-1-GO)", () => {
  it("inicia en ARMED con cuenta regresiva activa y bloquea teclas accidentales hasta Enter", () => {
    const s0 = createInitialReadyGate(true);
    expect(s0).toEqual({ phase: "ARMED", step: 0 });
    expect(resolveReadyGateKey(s0, "j")).toBe("ignore");
    expect(resolveReadyGateKey(s0, " ")).toBe("ignore");
    expect(resolveReadyGateKey(s0, "Enter")).toBe("start_countdown");
  });

  it("ejecuta transición completa ARMED -> 3 -> 2 -> 1 -> GO y reenvía teclas al motor en GO", () => {
    let s = createInitialReadyGate(true);
    s = startReadyGateCountdown(s);
    expect(s).toEqual({ phase: "COUNTDOWN", step: 3 });
    expect(resolveReadyGateKey(s, "j")).toBe("ignore");
    expect(resolveReadyGateKey(s, "Escape")).toBe("cancel_countdown");

    s = advanceReadyGateCountdown(s);
    expect(s).toEqual({ phase: "COUNTDOWN", step: 2 });

    s = advanceReadyGateCountdown(s);
    expect(s).toEqual({ phase: "COUNTDOWN", step: 1 });

    s = advanceReadyGateCountdown(s);
    expect(s).toEqual({ phase: "GO", step: 0 });
    expect(resolveReadyGateKey(s, "j")).toBe("forward_to_engine");
  });

  it("permite cancelar cuenta regresiva con Escape y soporta modo Inicio directo (countdownEnabled=false)", () => {
    const cancelled = cancelReadyGateCountdown(true);
    expect(cancelled).toEqual({ phase: "ARMED", step: 0 });

    const direct = createInitialReadyGate(false);
    expect(direct).toEqual({ phase: "GO", step: 0 });
    expect(resolveReadyGateKey(direct, "j")).toBe("forward_to_engine");
  });
});
