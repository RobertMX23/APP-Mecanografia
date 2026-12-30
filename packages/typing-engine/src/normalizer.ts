/**
 * @adr ADR-0001
 * Normalización Unicode NFC, segmentación de grafemas y validación ASCII 32–126.
 */

import type { CharsetMode } from "./types.js";

export const IGNORED_MODIFIER_KEYS = new Set<string>([
  "Shift",
  "Control",
  "Alt",
  "AltGraph",
  "Meta",
  "CapsLock",
  "NumLock",
  "ScrollLock",
  "Escape",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Home",
  "End",
  "PageUp",
  "PageDown",
  "Insert",
  "F1",
  "F2",
  "F3",
  "F4",
  "F5",
  "F6",
  "F7",
  "F8",
  "F9",
  "F10",
  "F11",
  "F12"
]);

export function normalizeToNfc(input: string): string {
  return input.normalize("NFC");
}

export function segmentGraphemes(text: string): string[] {
  const nfc = normalizeToNfc(text).replace(/\r\n/g, "\n");
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const segmenter = new Intl.Segmenter("es", { granularity: "grapheme" });
    return Array.from(segmenter.segment(nfc), (seg) => seg.segment);
  }
  return Array.from(nfc);
}

export function isPrintableAscii(char: string): boolean {
  if (char === "\n" || char === "\t") return true;
  if (char.length !== 1) return false;
  const code = char.charCodeAt(0);
  return code >= 32 && code <= 126;
}

export function stripDiacritics(char: string): string {
  return char.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

export function normalizeIncomingKey(
  rawKey: string,
  charsetMode: CharsetMode,
  validateNewlines: boolean
): string | null {
  if (rawKey === "Enter") {
    return validateNewlines ? "\n" : " ";
  }
  if (rawKey === "Tab") {
    return "\t";
  }
  const nfc = normalizeToNfc(rawKey);
  if (charsetMode === "ascii" && !isPrintableAscii(nfc)) {
    return null;
  }
  return nfc;
}
