/**
 * @adr ADR-0001
 * Track AI-Era Structured Typing (Océano Azul #4): JSON, Scripts CLI y Prompts para AI Agents.
 */

import type { SeedContentCapsule } from "../types.js";

export const AI_ERA_CAPSULES: readonly SeedContentCapsule[] = [
  {
    capsuleId: "seed-ai-json-01",
    title: "JSON: tool-call payload estructurado",
    trackType: "ai_agents",
    language: "en",
    charsetMode: "ascii",
    difficultyLevel: 6,
    validateNewlines: true,
    syntaxHint: "json",
    rawTextNfc: [
      "{",
      '  "tool": "verify_typing_session",',
      '  "args": { "layout": "ISO", "min_integrity": 0.85, "tags": ["nfc", "iki"] }',
      "}"
    ].join("\n")
  },
  {
    capsuleId: "seed-ai-cli-01",
    title: "CLI / Git & GCP: comandos con flags y pipes",
    trackType: "ai_agents",
    language: "en",
    charsetMode: "ascii",
    difficultyLevel: 6,
    validateNewlines: true,
    syntaxHint: "cli",
    rawTextNfc: [
      "git status -sb && npm run typecheck && npm test",
      "gcloud run deploy api-go --region=us-central1 --min-instances=0"
    ].join("\n")
  },
  {
    capsuleId: "seed-ai-prompt-01",
    title: "AI Agent Prompt: etiquetas XML y restricciones",
    trackType: "ai_agents",
    language: "bilingual",
    charsetMode: "unicode",
    difficultyLevel: 6,
    validateNewlines: true,
    syntaxHint: "prompt",
    rawTextNfc: [
      "<role>Principal Cloud Architect</role>",
      "<constraints>Latencia < 16 ms; 0 imports DOM; validar Unicode NFC.</constraints>",
      "<output>JSON estricto con métricas y diagnóstico.</output>"
    ]
      .join("\n")
      .normalize("NFC")
  }
];
