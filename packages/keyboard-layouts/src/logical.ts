/**
 * @adr ADR-0001
 * Distribuciones lógicas completas (incluye fila numérica y modificadores — cierre BUG-02).
 */

import type { KeyLabel } from "./types.js";

const CONTROL_KEYS: ReadonlyArray<readonly [string, KeyLabel]> = [
  ["Tab", { normal: "Tab" }],
  ["CapsLock", { normal: "Bloq" }],
  ["ShiftLeft", { normal: "Shift" }],
  ["ShiftRight", { normal: "Shift" }],
  ["ControlLeft", { normal: "Ctrl" }],
  ["ControlRight", { normal: "Ctrl" }],
  ["MetaLeft", { normal: "Win" }],
  ["MetaRight", { normal: "Fn" }],
  ["ContextMenu", { normal: "Menú" }],
  ["AltLeft", { normal: "Alt" }],
  ["AltRight", { normal: "AltGr" }],
  ["Space", { normal: "Espacio" }],
  ["Enter", { normal: "↵" }],
  ["Backspace", { normal: "⌫" }]
];

const BASE_QWERTY_LETTERS: ReadonlyArray<readonly [string, KeyLabel]> = [
  ...CONTROL_KEYS,
  ["KeyQ", { normal: "q", shift: "Q" }],
  ["KeyW", { normal: "w", shift: "W" }],
  ["KeyE", { normal: "e", shift: "E" }],
  ["KeyR", { normal: "r", shift: "R" }],
  ["KeyT", { normal: "t", shift: "T" }],
  ["KeyY", { normal: "y", shift: "Y" }],
  ["KeyU", { normal: "u", shift: "U" }],
  ["KeyI", { normal: "i", shift: "I" }],
  ["KeyO", { normal: "o", shift: "O" }],
  ["KeyP", { normal: "p", shift: "P" }],
  ["KeyA", { normal: "a", shift: "A" }],
  ["KeyS", { normal: "s", shift: "S" }],
  ["KeyD", { normal: "d", shift: "D" }],
  ["KeyF", { normal: "f", shift: "F" }],
  ["KeyG", { normal: "g", shift: "G" }],
  ["KeyH", { normal: "h", shift: "H" }],
  ["KeyJ", { normal: "j", shift: "J" }],
  ["KeyK", { normal: "k", shift: "K" }],
  ["KeyL", { normal: "l", shift: "L" }],
  ["KeyZ", { normal: "z", shift: "Z" }],
  ["KeyX", { normal: "x", shift: "X" }],
  ["KeyC", { normal: "c", shift: "C" }],
  ["KeyV", { normal: "v", shift: "V" }],
  ["KeyB", { normal: "b", shift: "B" }],
  ["KeyN", { normal: "n", shift: "N" }],
  ["KeyM", { normal: "m", shift: "M" }]
];

const EN_US_NUMBER_ROW: ReadonlyArray<readonly [string, KeyLabel]> = [
  ["Backquote", { normal: "`", shift: "~" }],
  ["Digit1", { normal: "1", shift: "!" }],
  ["Digit2", { normal: "2", shift: "@" }],
  ["Digit3", { normal: "3", shift: "#" }],
  ["Digit4", { normal: "4", shift: "$" }],
  ["Digit5", { normal: "5", shift: "%" }],
  ["Digit6", { normal: "6", shift: "^" }],
  ["Digit7", { normal: "7", shift: "&" }],
  ["Digit8", { normal: "8", shift: "*" }],
  ["Digit9", { normal: "9", shift: "(" }],
  ["Digit0", { normal: "0", shift: ")" }]
];

const ES_LA_NUMBER_ROW: ReadonlyArray<readonly [string, KeyLabel]> = [
  ["Backquote", { normal: "|", shift: "°", altGr: "¬" }],
  ["Digit1", { normal: "1", shift: "!" }],
  ["Digit2", { normal: "2", shift: '"' }],
  ["Digit3", { normal: "3", shift: "#" }],
  ["Digit4", { normal: "4", shift: "$" }],
  ["Digit5", { normal: "5", shift: "%" }],
  ["Digit6", { normal: "6", shift: "&" }],
  ["Digit7", { normal: "7", shift: "/" }],
  ["Digit8", { normal: "8", shift: "(" }],
  ["Digit9", { normal: "9", shift: ")" }],
  ["Digit0", { normal: "0", shift: "=" }]
];

const ES_ES_NUMBER_ROW: ReadonlyArray<readonly [string, KeyLabel]> = [
  ["Backquote", { normal: "º", shift: "ª", altGr: "\\" }],
  ["Digit1", { normal: "1", shift: "!", altGr: "|" }],
  ["Digit2", { normal: "2", shift: '"', altGr: "@" }],
  ["Digit3", { normal: "3", shift: "·", altGr: "#" }],
  ["Digit4", { normal: "4", shift: "$", altGr: "~" }],
  ["Digit5", { normal: "5", shift: "%" }],
  ["Digit6", { normal: "6", shift: "&", altGr: "¬" }],
  ["Digit7", { normal: "7", shift: "/" }],
  ["Digit8", { normal: "8", shift: "(" }],
  ["Digit9", { normal: "9", shift: ")" }],
  ["Digit0", { normal: "0", shift: "=" }]
];

const EN_US_QWERTY = new Map<string, KeyLabel>([
  ...BASE_QWERTY_LETTERS,
  ...EN_US_NUMBER_ROW,
  ["Semicolon", { normal: ";", shift: ":" }],
  ["Quote", { normal: "'", shift: '"' }],
  ["BracketLeft", { normal: "[", shift: "{" }],
  ["BracketRight", { normal: "]", shift: "}" }],
  ["Backslash", { normal: "\\", shift: "|" }],
  ["Comma", { normal: ",", shift: "<" }],
  ["Period", { normal: ".", shift: ">" }],
  ["Slash", { normal: "/", shift: "?" }],
  ["Minus", { normal: "-", shift: "_" }],
  ["Equal", { normal: "=", shift: "+" }]
]);

const ES_LA_QWERTY = new Map<string, KeyLabel>([
  ...BASE_QWERTY_LETTERS,
  ...ES_LA_NUMBER_ROW,
  ["KeyQ", { normal: "q", shift: "Q", altGr: "@" }],
  ["Semicolon", { normal: "ñ", shift: "Ñ" }],
  ["BracketLeft", { normal: "´", shift: "¨", isDeadKey: true }],
  ["BracketRight", { normal: "+", shift: "*", altGr: "~" }],
  ["Quote", { normal: "{", shift: "[", altGr: "^" }],
  ["Backslash", { normal: "}", shift: "]", altGr: "`" }],
  ["IntlBackslash", { normal: "<", shift: ">" }],
  ["Minus", { normal: "'", shift: "?" }],
  ["Equal", { normal: "¿", shift: "¡" }],
  ["Comma", { normal: ",", shift: ";" }],
  ["Period", { normal: ".", shift: ":" }],
  ["Slash", { normal: "-", shift: "_" }]
]);

const ES_ES_QWERTY = new Map<string, KeyLabel>([
  ...BASE_QWERTY_LETTERS,
  ...ES_ES_NUMBER_ROW,
  ["Semicolon", { normal: "ñ", shift: "Ñ" }],
  ["BracketLeft", { normal: "`", shift: "^", altGr: "[", isDeadKey: true }],
  ["BracketRight", { normal: "+", shift: "*", altGr: "]" }],
  ["Quote", { normal: "´", shift: "¨", altGr: "{", isDeadKey: true }],
  ["Backslash", { normal: "ç", shift: "Ç", altGr: "}" }],
  ["IntlBackslash", { normal: "<", shift: ">" }],
  ["Minus", { normal: "'", shift: "?" }],
  ["Equal", { normal: "¡", shift: "¿" }],
  ["Comma", { normal: ",", shift: ";" }],
  ["Period", { normal: ".", shift: ":" }],
  ["Slash", { normal: "-", shift: "_" }]
]);

const EN_US_COLEMAK = new Map<string, KeyLabel>([
  ...EN_US_QWERTY,
  ["KeyE", { normal: "f", shift: "F" }],
  ["KeyR", { normal: "p", shift: "P" }],
  ["KeyT", { normal: "g", shift: "G" }],
  ["KeyY", { normal: "j", shift: "J" }],
  ["KeyU", { normal: "l", shift: "L" }],
  ["KeyI", { normal: "u", shift: "U" }],
  ["KeyO", { normal: "y", shift: "Y" }],
  ["KeyP", { normal: ";", shift: ":" }],
  ["KeyS", { normal: "r", shift: "R" }],
  ["KeyD", { normal: "s", shift: "S" }],
  ["KeyF", { normal: "t", shift: "T" }],
  ["KeyG", { normal: "d", shift: "D" }],
  ["KeyJ", { normal: "n", shift: "N" }],
  ["KeyK", { normal: "e", shift: "E" }],
  ["KeyL", { normal: "i", shift: "I" }],
  ["Semicolon", { normal: "o", shift: "O" }],
  ["KeyN", { normal: "k", shift: "K" }]
]);

const LAYOUT_REGISTRY: Readonly<Record<string, ReadonlyMap<string, KeyLabel>>> = {
  "en-US-qwerty": EN_US_QWERTY,
  "es-LA-qwerty": ES_LA_QWERTY,
  "es-ES-qwerty": ES_ES_QWERTY,
  "en-US-colemak": EN_US_COLEMAK
};

export const SUPPORTED_LAYOUT_IDS = Object.keys(LAYOUT_REGISTRY);

export function getLayoutLabels(layoutId: string): ReadonlyMap<string, KeyLabel> {
  return LAYOUT_REGISTRY[layoutId] ?? EN_US_QWERTY;
}

/**
 * Resuelve el KeyboardEvent.code físico esperado para un carácter objetivo
 * (incluyendo vocales acentuadas que mapean a su letra base para guía visual).
 */
export function resolveCodeForChar(char: string, layoutId: string): string | null {
  if (char === " ") return "Space";
  if (char === "\n") return "Enter";
  if (char === "\t") return "Tab";

  const labels = getLayoutLabels(layoutId);
  for (const [code, lbl] of labels.entries()) {
    if (lbl.normal === char || lbl.shift === char || lbl.altGr === char) {
      return code;
    }
  }

  // Fallback para vocales acentuadas (ej. 'á' -> 'a')
  const base = char.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (base && base !== char) {
    for (const [code, lbl] of labels.entries()) {
      if (lbl.normal === base || lbl.shift === base) {
        return code;
      }
    }
  }
  return null;
}

const NUMPAD_DISPLAY_LABELS: Readonly<Record<string, string>> = {
  Numpad0: "Num 0",
  Numpad1: "Num 1",
  Numpad2: "Num 2",
  Numpad3: "Num 3",
  Numpad4: "Num 4",
  Numpad5: "Num 5",
  Numpad6: "Num 6",
  Numpad7: "Num 7",
  Numpad8: "Num 8",
  Numpad9: "Num 9",
  NumpadSubtract: "Num -",
  NumpadAdd: "Num +",
  NumpadMultiply: "Num *",
  NumpadDivide: "Num /",
  NumpadDecimal: "Num .",
  NumpadEnter: "Num ↵"
};

export function formatCodeDisplayLabel(code: string, layoutId: string): string {
  const numpad = NUMPAD_DISPLAY_LABELS[code];
  if (numpad) return numpad;

  const lbl = getLayoutLabels(layoutId).get(code);
  if (lbl) {
    return lbl.normal.length === 1 ? lbl.normal.toUpperCase() : lbl.normal;
  }
  return code;
}
