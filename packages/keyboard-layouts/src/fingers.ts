/**
 * @adr ADR-0001
 * Mapa ergonómico de dedos por KeyboardEvent.code (soporta ANSI, ISO IntlBackslash y JIS IntlRo/IntlYen).
 */

import type { FingerId, PhysicalStandard } from "./types.js";

const FINGER_BY_CODE: Readonly<Record<string, FingerId>> = {
  // Mano izquierda — meñique
  Backquote: "left-pinky",
  Digit1: "left-pinky",
  Tab: "left-pinky",
  KeyQ: "left-pinky",
  CapsLock: "left-pinky",
  KeyA: "left-pinky",
  ShiftLeft: "left-pinky",
  IntlBackslash: "left-pinky",
  KeyZ: "left-pinky",
  ControlLeft: "left-pinky",
  // Mano izquierda — anular
  Digit2: "left-ring",
  KeyW: "left-ring",
  KeyS: "left-ring",
  KeyX: "left-ring",
  // Mano izquierda — medio
  Digit3: "left-middle",
  KeyE: "left-middle",
  KeyD: "left-middle",
  KeyC: "left-middle",
  // Mano izquierda — índice
  Digit4: "left-index",
  Digit5: "left-index",
  KeyR: "left-index",
  KeyT: "left-index",
  KeyF: "left-index",
  KeyG: "left-index",
  KeyV: "left-index",
  KeyB: "left-index",
  // Pulgares
  AltLeft: "left-thumb",
  Space: "right-thumb",
  AltRight: "right-thumb",
  // Mano derecha — índice
  Digit6: "right-index",
  Digit7: "right-index",
  KeyY: "right-index",
  KeyU: "right-index",
  KeyH: "right-index",
  KeyJ: "right-index",
  KeyN: "right-index",
  KeyM: "right-index",
  // Mano derecha — medio
  Digit8: "right-middle",
  KeyI: "right-middle",
  KeyK: "right-middle",
  Comma: "right-middle",
  // Mano derecha — anular
  Digit9: "right-ring",
  KeyO: "right-ring",
  KeyL: "right-ring",
  Period: "right-ring",
  // Mano derecha — meñique
  Digit0: "right-pinky",
  Minus: "right-pinky",
  Equal: "right-pinky",
  IntlYen: "right-pinky",
  Backspace: "right-pinky",
  KeyP: "right-pinky",
  BracketLeft: "right-pinky",
  BracketRight: "right-pinky",
  Backslash: "right-pinky",
  Semicolon: "right-pinky",
  Quote: "right-pinky",
  Enter: "right-pinky",
  Slash: "right-pinky",
  IntlRo: "right-pinky",
  ShiftRight: "right-pinky",
  ControlRight: "right-pinky"
};

export function resolveFingerForCode(
  code: string,
  standard: PhysicalStandard
): FingerId | null {
  if (code === "IntlBackslash" && standard !== "ISO") {
    return null;
  }
  if ((code === "IntlYen" || code === "IntlRo") && standard !== "JIS") {
    return null;
  }
  return FINGER_BY_CODE[code] ?? null;
}
