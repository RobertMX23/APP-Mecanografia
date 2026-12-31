import { describe, expect, it } from "vitest";
import { CATALOG_CAPSULES } from "../src/catalog.js";

describe("apps/web — Catálogo Plug-and-Play .json (CAT-01)", () => {
  it("descubre automáticamente los 18 archivos .json (>= 3 por cada uno de los 6 tracks, fundamentos primero)", () => {
    expect(CATALOG_CAPSULES.length).toBeGreaterThanOrEqual(18);
    expect(CATALOG_CAPSULES[0]?.trackType).toBe("fundamentos");
    expect(CATALOG_CAPSULES[0]?.capsuleId).toBe("seed-fund-01");

    const requiredTracks = [
      "fundamentos",
      "positivo",
      "poesia",
      "correo",
      "codigo",
      "ai_agents"
    ] as const;

    for (const track of requiredTracks) {
      const count = CATALOG_CAPSULES.filter((c) => c.trackType === track).length;
      expect(count, `Track ${track} debe tener al menos 3 ejercicios`).toBeGreaterThanOrEqual(3);
    }
  });
});
