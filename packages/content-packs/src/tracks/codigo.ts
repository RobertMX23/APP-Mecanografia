/**
 * @adr ADR-0001
 * Track Código (Océano Azul #3): C, C++ y Common Lisp en ASCII estricto (32-126).
 */

import type { SeedContentCapsule } from "../types.js";

export const CODE_CAPSULES: readonly SeedContentCapsule[] = [
  {
    capsuleId: "seed-code-c-01",
    title: "C: punteros y bucle seguro",
    trackType: "codigo",
    language: "en",
    charsetMode: "ascii",
    difficultyLevel: 6,
    validateNewlines: true,
    syntaxHint: "c",
    rawTextNfc: [
      "int sum_array(const int *arr, size_t n) {",
      "  int total = 0;",
      "  for (size_t i = 0; i < n; ++i) { total += arr[i]; }",
      "  return total;",
      "}"
    ].join("\n")
  },
  {
    capsuleId: "seed-code-cpp-01",
    title: "C++20: templates y std::vector",
    trackType: "codigo",
    language: "en",
    charsetMode: "ascii",
    difficultyLevel: 7,
    validateNewlines: true,
    syntaxHint: "cpp",
    rawTextNfc: [
      "template <typename T>",
      "T clamp_val(const T& v, const T& lo, const T& hi) {",
      "  return (v < lo) ? lo : (hi < v ? hi : v);",
      "}"
    ].join("\n")
  },
  {
    capsuleId: "seed-code-lisp-01",
    title: "Common Lisp: paréntesis y recursión",
    trackType: "codigo",
    language: "en",
    charsetMode: "ascii",
    difficultyLevel: 7,
    validateNewlines: true,
    syntaxHint: "lisp",
    rawTextNfc: [
      "(defun factorial (n)",
      "  (if (<= n 1)",
      "      1",
      "      (* n (factorial (- n 1)))))"
    ].join("\n")
  }
];
