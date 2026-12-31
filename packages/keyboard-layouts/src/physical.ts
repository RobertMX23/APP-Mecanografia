/**
 * @adr ADR-0001
 * @contract docs/arquitectura/diagramas/core-hexagonal-c4.md
 */

import type { KeyGeometry, PhysicalStandard } from "./types.js";

const COMMON_NUMBER_ROW: readonly KeyGeometry[] = [
  { code: "Backquote", row: 0, col: 0, widthUnits: 1 },
  { code: "Digit1", row: 0, col: 1, widthUnits: 1 },
  { code: "Digit2", row: 0, col: 2, widthUnits: 1 },
  { code: "Digit3", row: 0, col: 3, widthUnits: 1 },
  { code: "Digit4", row: 0, col: 4, widthUnits: 1 },
  { code: "Digit5", row: 0, col: 5, widthUnits: 1 },
  { code: "Digit6", row: 0, col: 6, widthUnits: 1 },
  { code: "Digit7", row: 0, col: 7, widthUnits: 1 },
  { code: "Digit8", row: 0, col: 8, widthUnits: 1 },
  { code: "Digit9", row: 0, col: 9, widthUnits: 1 },
  { code: "Digit0", row: 0, col: 10, widthUnits: 1 },
  { code: "Minus", row: 0, col: 11, widthUnits: 1 },
  { code: "Equal", row: 0, col: 12, widthUnits: 1 },
  { code: "Backspace", row: 0, col: 13, widthUnits: 2 }
];

const COMMON_TOP_ROW: readonly KeyGeometry[] = [
  { code: "Tab", row: 1, col: 0, widthUnits: 1.5 },
  { code: "KeyQ", row: 1, col: 1, widthUnits: 1 },
  { code: "KeyW", row: 1, col: 2, widthUnits: 1 },
  { code: "KeyE", row: 1, col: 3, widthUnits: 1 },
  { code: "KeyR", row: 1, col: 4, widthUnits: 1 },
  { code: "KeyT", row: 1, col: 5, widthUnits: 1 },
  { code: "KeyY", row: 1, col: 6, widthUnits: 1 },
  { code: "KeyU", row: 1, col: 7, widthUnits: 1 },
  { code: "KeyI", row: 1, col: 8, widthUnits: 1 },
  { code: "KeyO", row: 1, col: 9, widthUnits: 1 },
  { code: "KeyP", row: 1, col: 10, widthUnits: 1 },
  { code: "BracketLeft", row: 1, col: 11, widthUnits: 1 },
  { code: "BracketRight", row: 1, col: 12, widthUnits: 1 }
];

const COMMON_HOME_ROW: readonly KeyGeometry[] = [
  { code: "CapsLock", row: 2, col: 0, widthUnits: 1.75 },
  { code: "KeyA", row: 2, col: 1, widthUnits: 1, isHomeRow: true },
  { code: "KeyS", row: 2, col: 2, widthUnits: 1, isHomeRow: true },
  { code: "KeyD", row: 2, col: 3, widthUnits: 1, isHomeRow: true },
  { code: "KeyF", row: 2, col: 4, widthUnits: 1, isHomeRow: true },
  { code: "KeyG", row: 2, col: 5, widthUnits: 1 },
  { code: "KeyH", row: 2, col: 6, widthUnits: 1 },
  { code: "KeyJ", row: 2, col: 7, widthUnits: 1, isHomeRow: true },
  { code: "KeyK", row: 2, col: 8, widthUnits: 1, isHomeRow: true },
  { code: "KeyL", row: 2, col: 9, widthUnits: 1, isHomeRow: true },
  { code: "Semicolon", row: 2, col: 10, widthUnits: 1, isHomeRow: true },
  { code: "Quote", row: 2, col: 11, widthUnits: 1 }
];

const COMMON_BOTTOM_LETTERS: readonly KeyGeometry[] = [
  { code: "KeyZ", row: 3, col: 2, widthUnits: 1 },
  { code: "KeyX", row: 3, col: 3, widthUnits: 1 },
  { code: "KeyC", row: 3, col: 4, widthUnits: 1 },
  { code: "KeyV", row: 3, col: 5, widthUnits: 1 },
  { code: "KeyB", row: 3, col: 6, widthUnits: 1 },
  { code: "KeyN", row: 3, col: 7, widthUnits: 1 },
  { code: "KeyM", row: 3, col: 8, widthUnits: 1 },
  { code: "Comma", row: 3, col: 9, widthUnits: 1 },
  { code: "Period", row: 3, col: 10, widthUnits: 1 },
  { code: "Slash", row: 3, col: 11, widthUnits: 1 }
];

const SPACE_ROW: readonly KeyGeometry[] = [
  { code: "ControlLeft", row: 4, col: 0, widthUnits: 1.25 },
  { code: "MetaLeft", row: 4, col: 1, widthUnits: 1.25 },
  { code: "AltLeft", row: 4, col: 2, widthUnits: 1.25 },
  { code: "Space", row: 4, col: 3, widthUnits: 6.25 },
  { code: "AltRight", row: 4, col: 4, widthUnits: 1.25 },
  { code: "MetaRight", row: 4, col: 5, widthUnits: 1.25 },
  { code: "ContextMenu", row: 4, col: 6, widthUnits: 1.25 },
  { code: "ControlRight", row: 4, col: 7, widthUnits: 1.25 }
];

const ANSI_GEOMETRY: readonly KeyGeometry[] = [
  ...COMMON_NUMBER_ROW,
  ...COMMON_TOP_ROW,
  { code: "Backslash", row: 1, col: 13, widthUnits: 1.5 },
  ...COMMON_HOME_ROW,
  { code: "Enter", row: 2, col: 12, widthUnits: 2.25 },
  { code: "ShiftLeft", row: 3, col: 0, widthUnits: 2.25 },
  ...COMMON_BOTTOM_LETTERS.map((k) => ({ ...k, col: k.col - 1 })),
  { code: "ShiftRight", row: 3, col: 11, widthUnits: 2.75 },
  ...SPACE_ROW
];

const ISO_GEOMETRY: readonly KeyGeometry[] = [
  ...COMMON_NUMBER_ROW,
  ...COMMON_TOP_ROW,
  { code: "Enter", row: 1, col: 13, widthUnits: 1.5 },
  ...COMMON_HOME_ROW,
  { code: "Backslash", row: 2, col: 12, widthUnits: 1 },
  { code: "Enter", row: 2, col: 13, widthUnits: 1.25 },
  { code: "ShiftLeft", row: 3, col: 0, widthUnits: 1.25 },
  { code: "IntlBackslash", row: 3, col: 1, widthUnits: 1 },
  ...COMMON_BOTTOM_LETTERS,
  { code: "ShiftRight", row: 3, col: 12, widthUnits: 2.75 },
  ...SPACE_ROW
];

const JIS_GEOMETRY: readonly KeyGeometry[] = [
  ...COMMON_NUMBER_ROW.slice(0, -1),
  { code: "IntlYen", row: 0, col: 13, widthUnits: 1 },
  { code: "Backspace", row: 0, col: 14, widthUnits: 1 },
  ...COMMON_TOP_ROW,
  { code: "Enter", row: 1, col: 13, widthUnits: 1.5 },
  ...COMMON_HOME_ROW,
  { code: "Backslash", row: 2, col: 12, widthUnits: 1 },
  { code: "Enter", row: 2, col: 13, widthUnits: 1.25 },
  { code: "ShiftLeft", row: 3, col: 0, widthUnits: 2.25 },
  ...COMMON_BOTTOM_LETTERS.map((k) => ({ ...k, col: k.col - 1 })),
  { code: "IntlRo", row: 3, col: 11, widthUnits: 1 },
  { code: "ShiftRight", row: 3, col: 12, widthUnits: 1.75 },
  ...SPACE_ROW
];

export function getPhysicalGeometry(standard: PhysicalStandard): readonly KeyGeometry[] {
  switch (standard) {
    case "ANSI":
      return ANSI_GEOMETRY;
    case "ISO":
      return ISO_GEOMETRY;
    case "JIS":
      return JIS_GEOMETRY;
  }
}
