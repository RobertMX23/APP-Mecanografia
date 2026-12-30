/**
 * @adr ADR-0001
 * Distribuciones lógicas de teclado (es-LA-qwerty, es-ES-qwerty, en-US-qwerty, en-US-colemak).
 */

import type { KeyLabel } from "./types.js";

const BASE_QWERTY_LETTERS: ReadonlyArray<readonly [string, KeyLabel]> = [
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
  ["KeyM", { normal: "m", shift: "M" }],
  ["Space", { normal: " " }],
  ["Enter", { normal: "↵" }],
  ["Backspace", { normal: "⌫" }]
];

const EN_US_QWERTY = new Map<string, KeyLabel>([
  ...BASE_QWERTY_LETTERS,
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
  ["Digit2", { normal: "2", shift: '"', altGr: "@" }],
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
