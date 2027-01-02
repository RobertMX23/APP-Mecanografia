/**
 * @adr ADR-0002
 * @contract docs/arquitectura/estandar-ui-ux.md (Pre-Start Overlay Keyboard-First + Countdown 3-2-1-GO)
 * @nfr NFR-01 (Cero overhead una vez en estado GO: el loop keydown -> paint sigue < 16 ms)
 * Máquina de estados pura (0 DOM) para el Pre-Start Gate de Práctica.
 */

export type ReadyGatePhase = "ARMED" | "COUNTDOWN" | "GO";

export interface ReadyGateState {
  readonly phase: ReadyGatePhase;
  /** 3, 2, 1 durante COUNTDOWN; 0 en ARMED o GO */
  readonly step: number;
}

export const COUNTDOWN_STEP_MS = 550; // 3 pasos = ~1.65 s total (rápido y enfocado)

export function createInitialReadyGate(countdownEnabled: boolean): ReadyGateState {
  return countdownEnabled
    ? { phase: "ARMED", step: 0 }
    : { phase: "GO", step: 0 };
}

export function startReadyGateCountdown(current: ReadyGateState): ReadyGateState {
  if (current.phase !== "ARMED") return current;
  return { phase: "COUNTDOWN", step: 3 };
}

export function advanceReadyGateCountdown(current: ReadyGateState): ReadyGateState {
  if (current.phase !== "COUNTDOWN") return current;
  if (current.step > 1) {
    return { phase: "COUNTDOWN", step: current.step - 1 };
  }
  return { phase: "GO", step: 0 };
}

export function cancelReadyGateCountdown(countdownEnabled: boolean): ReadyGateState {
  return createInitialReadyGate(countdownEnabled);
}

/**
 * Decide si una tecla física debe pasar al motor de mecanografía o ser absorbida por el Ready Gate.
 */
export function resolveReadyGateKey(
  state: ReadyGateState,
  key: string
): "forward_to_engine" | "start_countdown" | "cancel_countdown" | "ignore" {
  if (state.phase === "GO") {
    return "forward_to_engine";
  }
  if (state.phase === "ARMED") {
    return key === "Enter" ? "start_countdown" : "ignore";
  }
  // phase === "COUNTDOWN"
  return key === "Escape" ? "cancel_countdown" : "ignore";
}
