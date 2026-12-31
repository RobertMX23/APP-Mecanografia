import { describe, expect, it } from "vitest";
import {
  createKeyboardLayoutService,
  formatCodeDisplayLabel,
  resolveCodeForChar,
  SUPPORTED_LAYOUT_IDS
} from "../src/index.js";

describe("packages/keyboard-layouts (ANSI / ISO / JIS & Logical Maps)", () => {
  const service = createKeyboardLayoutService();

  it("ISO incluye IntlBackslash mientras ANSI no la incluye", () => {
    const isoCodes = service.getPhysicalGeometry("ISO").map((k) => k.code);
    const ansiCodes = service.getPhysicalGeometry("ANSI").map((k) => k.code);

    expect(isoCodes).toContain("IntlBackslash");
    expect(ansiCodes).not.toContain("IntlBackslash");
  });

  it("JIS incluye IntlYen e IntlRo", () => {
    const jisCodes = service.getPhysicalGeometry("JIS").map((k) => k.code);
    expect(jisCodes).toContain("IntlYen");
    expect(jisCodes).toContain("IntlRo");
  });

  it("asigna correctamente el dedo ergonómico según estándar físico", () => {
    expect(service.resolveFingerForCode("KeyJ", "ISO")).toBe("right-index");
    expect(service.resolveFingerForCode("IntlBackslash", "ISO")).toBe("left-pinky");
    expect(service.resolveFingerForCode("IntlBackslash", "ANSI")).toBeNull();
    expect(service.resolveFingerForCode("IntlRo", "JIS")).toBe("right-pinky");
    expect(service.resolveFingerForCode("IntlRo", "ISO")).toBeNull();
  });

  it("resuelve etiquetas lógicas para es-LA, es-ES, en-US y colemak", () => {
    expect(SUPPORTED_LAYOUT_IDS).toEqual(
      expect.arrayContaining([
        "es-LA-qwerty",
        "es-ES-qwerty",
        "en-US-qwerty",
        "en-US-colemak"
      ])
    );

    const esLa = service.getLayoutLabels("es-LA-qwerty");
    expect(esLa.get("Semicolon")?.normal).toBe("ñ");
    expect(esLa.get("BracketLeft")?.isDeadKey).toBe(true);
    expect(esLa.get("IntlBackslash")?.normal).toBe("<");

    const esEs = service.getLayoutLabels("es-ES-qwerty");
    expect(esEs.get("Quote")?.isDeadKey).toBe(true);
    expect(esEs.get("Backslash")?.normal).toBe("ç");

    const colemak = service.getLayoutLabels("en-US-colemak");
    expect(colemak.get("KeyJ")?.normal).toBe("n");
    expect(colemak.get("KeyK")?.normal).toBe("e");
  });

  it("BUG-02: fila numérica completa y resolución humana de tecla objetivo", () => {
    const esLa = service.getLayoutLabels("es-LA-qwerty");
    expect(esLa.get("Backquote")?.normal).toBe("|");
    expect(esLa.get("Digit1")?.normal).toBe("1");
    expect(esLa.get("Digit0")?.shift).toBe("=");

    expect(resolveCodeForChar("ñ", "es-LA-qwerty")).toBe("Semicolon");
    expect(resolveCodeForChar("á", "es-LA-qwerty")).toBe("KeyA");
    expect(resolveCodeForChar(" ", "es-LA-qwerty")).toBe("Space");
    expect(formatCodeDisplayLabel("Semicolon", "es-LA-qwerty")).toBe("Ñ");
    expect(formatCodeDisplayLabel("Space", "es-LA-qwerty")).toBe("Espacio");
  });

  it("BUG-003: todas las 5 filas suman exactamente 15.0u en ANSI, ISO y JIS", () => {
    for (const std of ["ANSI", "ISO", "JIS"] as const) {
      const geom = service.getPhysicalGeometry(std);
      for (let row = 0; row <= 4; row++) {
        const sum = geom
          .filter((k) => k.row === row)
          .reduce((acc, k) => acc + k.widthUnits, 0);
        expect(sum, `${std} fila ${row} debe sumar 15.0u`).toBeCloseTo(15.0, 5);
      }
    }
  });

  it("BUG-008: formatea códigos Numpad* a etiquetas humanas (Num 0, Num -, Num ↵)", () => {
    expect(formatCodeDisplayLabel("Numpad0", "es-LA-qwerty")).toBe("Num 0");
    expect(formatCodeDisplayLabel("NumpadSubtract", "es-LA-qwerty")).toBe("Num -");
    expect(formatCodeDisplayLabel("NumpadAdd", "es-LA-qwerty")).toBe("Num +");
    expect(formatCodeDisplayLabel("NumpadEnter", "es-LA-qwerty")).toBe("Num ↵");
  });
});
