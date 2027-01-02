/**
 * @adr ADR-0001, ADR-0006
 * Track Bilingüe / Aprendizaje de Idiomas ES <-> EN (T-50 / Océano Azul #11).
 */

import type { SeedContentCapsule } from "../types.js";

export const BILINGUAL_CAPSULES: readonly SeedContentCapsule[] = [
  {
    capsuleId: "seed-bil-01",
    title: "Tech News (EN -> ES): Local-First WebAssembly",
    trackType: "noticias",
    language: "bilingual",
    charsetMode: "unicode",
    difficultyLevel: 3,
    validateNewlines: false,
    syntaxHint: "plain",
    rawTextNfc:
      "Modern web applications run fast when the core engine executes locally in WebAssembly without waiting for network roundtrips.".normalize(
        "NFC"
      ),
    parallelTranslation:
      "Las aplicaciones web modernas corren rápido cuando el motor principal se ejecuta localmente en WebAssembly sin esperar viajes de red.",
    translationLang: "es"
  },
  {
    capsuleId: "seed-bil-02",
    title: "Cloud & AI News (EN -> ES): Event-Driven Telemetry",
    trackType: "noticias",
    language: "bilingual",
    charsetMode: "unicode",
    difficultyLevel: 4,
    validateNewlines: false,
    syntaxHint: "plain",
    rawTextNfc:
      "Cloud engineers decouple real-time analytics using asynchronous message queues so user interactions stay under sixteen milliseconds.".normalize(
        "NFC"
      ),
    parallelTranslation:
      "Los ingenieros en la nube desacoplan la analítica en tiempo real usando colas asíncronas para que la interacción del usuario se mantenga por debajo de dieciséis milisegundos.",
    translationLang: "es"
  },
  {
    capsuleId: "seed-bil-03",
    title: "Executive Bilingual (ES <-> EN): Daily Standup",
    trackType: "noticias",
    language: "bilingual",
    charsetMode: "unicode",
    difficultyLevel: 4,
    validateNewlines: false,
    syntaxHint: "plain",
    rawTextNfc:
      "We shipped the cryptographic badge verification today, reduced latency by forty percent, and prepared the bilingual track for global learners.".normalize(
        "NFC"
      ),
    parallelTranslation:
      "Hoy lanzamos la verificación criptográfica de insignias, redujimos la latencia en un cuarenta por ciento y preparamos el track bilingüe para estudiantes globales.",
    translationLang: "es"
  }
];
