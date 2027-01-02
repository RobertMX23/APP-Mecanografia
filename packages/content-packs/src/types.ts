/**
 * @adr ADR-0001, ADR-0006
 * @contract docs/arquitectura/inventario-variables-contratos.md
 * @nfr NFR-05 (offline-first seed capsules, 0 DOM imports)
 */

export type CharsetMode = "ascii" | "unicode";
export type TrackType =
  | "fundamentos"
  | "positivo"
  | "poesia"
  | "narrativa"
  | "correo"
  | "noticias"
  | "codigo"
  | "ai_agents"
  | "certificacion";

export type SyntaxHint = "plain" | "c" | "cpp" | "lisp" | "json" | "cli" | "prompt";

export interface SeedContentCapsule {
  readonly capsuleId: string;
  readonly title: string;
  readonly trackType: TrackType;
  readonly language: "es" | "en" | "bilingual";
  readonly charsetMode: CharsetMode;
  readonly difficultyLevel: number;
  readonly validateNewlines: boolean;
  readonly syntaxHint: SyntaxHint;
  readonly rawTextNfc: string;
  readonly parallelTranslation?: string | undefined;
  readonly translationLang?: string | undefined;
}
