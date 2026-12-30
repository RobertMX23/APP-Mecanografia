import { describe, expect, it } from "vitest";
import {
  createKeyboardLayoutService,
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
});
