import { describe, expect, it } from "vitest";
import { CATALOG_CAPSULES } from "../src/catalog.js";

describe("apps/web — Catálogo Plug-and-Play .json (CAT-01)", () => {
  it("descubre automáticamente los 11 archivos .json en orden pedagógico (fundamentos primero — BUG-009)", () => {
    expect(CATALOG_CAPSULES.length).toBeGreaterThanOrEqual(11);
    expect(CATALOG_CAPSULES[0]?.trackType).toBe("fundamentos");
    expect(CATALOG_CAPSULES[0]?.capsuleId).toBe("seed-fund-01");
    expect(CATALOG_CAPSULES.some((c) => c.capsuleId === "seed-fund-02")).toBe(true);
    expect(CATALOG_CAPSULES.some((c) => c.capsuleId === "seed-code-lisp-01")).toBe(true);
    expect(CATALOG_CAPSULES.some((c) => c.capsuleId === "seed-ai-prompt-01")).toBe(true);
  });
});
