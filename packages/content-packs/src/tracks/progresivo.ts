/**
 * @adr ADR-0001
 * Track Progresivo (Etapas 1-3): Fundamentos -> Aprendizaje Positivo -> Poesía -> Correos.
 */

import type { SeedContentCapsule } from "../types.js";

export const PROGRESSIVE_CAPSULES: readonly SeedContentCapsule[] = [
  {
    capsuleId: "seed-fund-01",
    title: "Fila guía: calentamiento rápido (jjj fff)",
    trackType: "fundamentos",
    language: "es",
    charsetMode: "unicode",
    difficultyLevel: 1,
    validateNewlines: false,
    syntaxHint: "plain",
    rawTextNfc: "jjj fff jfj kkk ddd kdk asdf jklñ fjdk slañ jjj kkk".normalize("NFC")
  },
  {
    capsuleId: "seed-pos-01",
    title: "Aprendizaje positivo: ritmo y precisión",
    trackType: "positivo",
    language: "es",
    charsetMode: "unicode",
    difficultyLevel: 3,
    validateNewlines: false,
    syntaxHint: "plain",
    rawTextNfc:
      "La velocidad llega sola cuando priorizas la precisión y el ritmo constante. Cada pulsación limpia construye memoria muscular duradera.".normalize(
        "NFC"
      )
  },
  {
    capsuleId: "seed-poesia-01",
    title: "Poesía: ritmo, tildes y saltos de línea",
    trackType: "poesia",
    language: "es",
    charsetMode: "unicode",
    difficultyLevel: 5,
    validateNewlines: true,
    syntaxHint: "plain",
    rawTextNfc: [
      "Sobre el silencio claro del teclado,",
      "danzan las sílabas sin mirar atrás;",
      "cada latido exacto y ordenado",
      "abre un camino nuevo de compás."
    ]
      .join("\n")
      .normalize("NFC")
  },
  {
    capsuleId: "seed-correo-01",
    title: "Correo profesional: respuesta ejecutiva",
    trackType: "correo",
    language: "es",
    charsetMode: "unicode",
    difficultyLevel: 5,
    validateNewlines: true,
    syntaxHint: "plain",
    rawTextNfc: [
      "Hola equipo,",
      "Confirmo que el despliegue en staging quedó validado a las 10:30.",
      "Pueden revisar métricas en ops@app-mecanografia.dev.",
      "Saludos, Roberto."
    ]
      .join("\n")
      .normalize("NFC")
  }
];
