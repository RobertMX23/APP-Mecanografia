import { describe, expect, it } from "vitest";
import {
  ALL_SEED_CAPSULES,
  buildCustomCapsule,
  buildErrorDrillCapsule,
  getCapsuleById,
  getCapsulesByTrack,
  loadCatalogModules
} from "../src/index.js";

describe("packages/content-packs — Cápsulas semilla offline y Catálogo Plug-and-Play (NFC & ASCII)", () => {
  it("contiene cápsulas para los 4 tracks MVP (progresivo, código C/C++/Lisp y AI-Era)", () => {
    expect(getCapsulesByTrack("fundamentos").length).toBeGreaterThan(0);
    expect(getCapsulesByTrack("positivo").length).toBeGreaterThan(0);
    expect(getCapsulesByTrack("poesia").length).toBeGreaterThan(0);
    expect(getCapsulesByTrack("correo").length).toBeGreaterThan(0);
    expect(getCapsulesByTrack("codigo").length).toBeGreaterThanOrEqual(3);
    expect(getCapsulesByTrack("ai_agents").length).toBeGreaterThanOrEqual(3);
  });

  it("todas las cápsulas tienen IDs únicos y texto normalizado a Unicode NFC", () => {
    const ids = new Set(ALL_SEED_CAPSULES.map((c) => c.capsuleId));
    expect(ids.size).toBe(ALL_SEED_CAPSULES.length);

    for (const c of ALL_SEED_CAPSULES) {
      expect(c.rawTextNfc.length).toBeGreaterThan(0);
      expect(c.rawTextNfc).toBe(c.rawTextNfc.normalize("NFC"));
    }
  });

  it("las cápsulas en modo ascii contienen únicamente caracteres ASCII imprimibles (32-126) y saltos de línea", () => {
    const asciiCapsules = ALL_SEED_CAPSULES.filter((c) => c.charsetMode === "ascii");
    expect(asciiCapsules.length).toBeGreaterThanOrEqual(5);

    for (const c of asciiCapsules) {
      for (const ch of c.rawTextNfc) {
        const code = ch.charCodeAt(0);
        const valid = ch === "\n" || ch === "\t" || (code >= 32 && code <= 126);
        expect(valid, `Carácter no ASCII '${ch}' en ${c.capsuleId}`).toBe(true);
      }
    }
  });

  it("recupera cápsula específica por ID", () => {
    const lisp = getCapsuleById("seed-code-lisp-01");
    expect(lisp?.syntaxHint).toBe("lisp");
    expect(lisp?.validateNewlines).toBe(true);
  });

  it("CAT-01: loadCatalogModules valida esquema, deduplica y normaliza NFC; builders generan cápsulas válidas", () => {
    const loaded = loadCatalogModules({
      "fundamentos/01.json": {
        capsuleId: "plug-01",
        title: "Ejercicio Plug-and-Play",
        trackType: "fundamentos",
        language: "es",
        charsetMode: "unicode",
        difficultyLevel: 1,
        validateNewlines: false,
        syntaxHint: "plain",
        rawTextNfc: "a\u0301 e\u0301"
      },
      "fundamentos/dup.json": {
        capsuleId: "plug-01",
        title: "Duplicado ignorado",
        trackType: "fundamentos",
        language: "es",
        charsetMode: "unicode",
        difficultyLevel: 1,
        validateNewlines: false,
        syntaxHint: "plain",
        rawTextNfc: "dup"
      }
    });

    expect(loaded.length).toBe(1);
    expect(loaded[0]!.rawTextNfc).toBe("á é");

    const custom = buildCustomCapsule({
      title: "Mi práctica libre",
      rawText: "Hola mundo\nSegunda línea"
    });
    expect(custom.validateNewlines).toBe(true);
    expect(custom.rawTextNfc).toBe("Hola mundo\nSegunda línea");

    const drill = buildErrorDrillCapsule(["ñ", "j"], loaded[0]!);
    expect(drill.rawTextNfc).toContain("ñññ");
    expect(drill.rawTextNfc).toContain("jjj");
  });
});
