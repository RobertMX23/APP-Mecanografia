/**
 * @adr ADR-0001, ADR-0006
 * @contract contracts/schemas/capsule.schema.json
 * @nfr NFR-05 (0 DOM imports, plug-and-play catalog loader + custom/drill builders)
 */

import type { CharsetMode, SeedContentCapsule, SyntaxHint, TrackType } from "./types.js";

const VALID_TRACKS = new Set<TrackType>([
  "fundamentos",
  "positivo",
  "poesia",
  "narrativa",
  "correo",
  "noticias",
  "codigo",
  "ai_agents",
  "certificacion"
]);

const VALID_LANGS = new Set(["es", "en", "bilingual"]);
const VALID_CHARSETS = new Set<CharsetMode>(["ascii", "unicode"]);
const VALID_SYNTAX = new Set<SyntaxHint>([
  "plain",
  "c",
  "cpp",
  "lisp",
  "json",
  "cli",
  "prompt"
]);

function isStrictAsciiText(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code === 10) continue; // \n
    if (code < 32 || code > 126) return false;
  }
  return true;
}

export function validateAndNormalizeCapsule(raw: unknown): SeedContentCapsule {
  if (!raw || typeof raw !== "object") {
    throw new Error("Capsule JSON must be an object");
  }
  const obj = raw as Record<string, unknown>;
  const capsuleId = typeof obj["capsuleId"] === "string" ? obj["capsuleId"].trim() : "";
  const title = typeof obj["title"] === "string" ? obj["title"].trim() : "";
  const trackType = obj["trackType"] as TrackType;
  const language = obj["language"] as SeedContentCapsule["language"];
  const charsetMode = obj["charsetMode"] as CharsetMode;
  const difficultyLevel = Number(obj["difficultyLevel"]);
  const validateNewlines = Boolean(obj["validateNewlines"]);
  const syntaxHint = obj["syntaxHint"] as SyntaxHint;
  const rawText = typeof obj["rawTextNfc"] === "string" ? obj["rawTextNfc"].normalize("NFC") : "";

  if (capsuleId.length < 3) throw new Error(`Invalid capsuleId: "${capsuleId}"`);
  if (title.length < 3) throw new Error(`Invalid title for ${capsuleId}`);
  if (!VALID_TRACKS.has(trackType)) throw new Error(`Invalid trackType for ${capsuleId}`);
  if (!VALID_LANGS.has(language)) throw new Error(`Invalid language for ${capsuleId}`);
  if (!VALID_CHARSETS.has(charsetMode)) throw new Error(`Invalid charsetMode for ${capsuleId}`);
  if (!Number.isInteger(difficultyLevel) || difficultyLevel < 1 || difficultyLevel > 10) {
    throw new Error(`Invalid difficultyLevel for ${capsuleId}`);
  }
  if (!VALID_SYNTAX.has(syntaxHint)) throw new Error(`Invalid syntaxHint for ${capsuleId}`);
  if (rawText.length === 0) throw new Error(`Empty rawTextNfc for ${capsuleId}`);
  if (charsetMode === "ascii" && !isStrictAsciiText(rawText)) {
    throw new Error(`Non-ASCII character found in ASCII capsule ${capsuleId}`);
  }

  const parallelTranslation =
    typeof obj["parallelTranslation"] === "string" && obj["parallelTranslation"].trim().length > 0
      ? obj["parallelTranslation"].trim().normalize("NFC")
      : undefined;
  const translationLang =
    typeof obj["translationLang"] === "string" && obj["translationLang"].trim().length > 0
      ? obj["translationLang"].trim()
      : undefined;

  return {
    capsuleId,
    title,
    trackType,
    language,
    charsetMode,
    difficultyLevel,
    validateNewlines,
    syntaxHint,
    rawTextNfc: rawText,
    ...(parallelTranslation ? { parallelTranslation } : {}),
    ...(translationLang ? { translationLang } : {})
  };
}

const TRACK_ORDER: Readonly<Record<TrackType, number>> = {
  fundamentos: 1,
  positivo: 2,
  poesia: 3,
  correo: 4,
  codigo: 5,
  ai_agents: 6,
  narrativa: 7,
  noticias: 8,
  certificacion: 9
};

export function loadCatalogModules(
  modules: Record<string, unknown>
): readonly SeedContentCapsule[] {
  const seen = new Set<string>();
  const list: SeedContentCapsule[] = [];

  for (const raw of Object.values(modules)) {
    const cap = validateAndNormalizeCapsule(raw);
    if (seen.has(cap.capsuleId)) continue;
    seen.add(cap.capsuleId);
    list.push(cap);
  }

  return list.sort((a, b) => {
    const orderDiff = (TRACK_ORDER[a.trackType] ?? 99) - (TRACK_ORDER[b.trackType] ?? 99);
    if (orderDiff !== 0) return orderDiff;
    if (a.difficultyLevel !== b.difficultyLevel) return a.difficultyLevel - b.difficultyLevel;
    return a.capsuleId.localeCompare(b.capsuleId);
  });
}

export function buildCustomCapsule(params: {
  readonly title: string;
  readonly rawText: string;
  readonly charsetMode?: CharsetMode;
  readonly validateNewlines?: boolean;
}): SeedContentCapsule {
  const cleaned = params.rawText.replace(/\r\n/g, "\n").trim().normalize("NFC");
  if (!cleaned) {
    throw new Error("El texto personalizado no puede estar vacío");
  }
  return {
    capsuleId: `custom-${Date.now()}`,
    title: params.title.trim() || "Texto personalizado",
    trackType: "positivo",
    language: "es",
    charsetMode: params.charsetMode ?? "unicode",
    difficultyLevel: 3,
    validateNewlines: params.validateNewlines ?? cleaned.includes("\n"),
    syntaxHint: "plain",
    rawTextNfc: cleaned
  };
}

export function buildErrorDrillCapsule(
  errorChars: readonly string[],
  baseCapsule: SeedContentCapsule
): SeedContentCapsule {
  const unique = [...new Set(errorChars.filter((c) => c !== "\n"))];
  const pool = unique.length > 0 ? unique : ["f", "j"];
  const groups: string[] = [];
  for (let round = 0; round < 3; round++) {
    for (const ch of pool) {
      if (ch === " ") {
        groups.push("f j");
      } else {
        groups.push(`${ch}${ch}${ch}`);
      }
    }
    if (pool.length >= 2) {
      groups.push(pool.slice(0, 4).join(""));
    }
  }
  return {
    capsuleId: `drill-${Date.now()}`,
    title: `Repaso dirigido (${pool.map((c) => (c === " " ? "Espacio" : c)).join(", ")})`,
    trackType: baseCapsule.trackType,
    language: baseCapsule.language,
    charsetMode: baseCapsule.charsetMode,
    difficultyLevel: baseCapsule.difficultyLevel,
    validateNewlines: false,
    syntaxHint: "plain",
    rawTextNfc: groups.join(" ").trim()
  };
}
