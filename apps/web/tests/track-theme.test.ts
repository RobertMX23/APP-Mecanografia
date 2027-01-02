import { describe, expect, it } from "vitest";
import { CATALOG_CAPSULES } from "../src/catalog.js";
import {
  TRACK_VISUAL_META,
  getTrackVisualMeta
} from "../src/utils/track-theme.js";

describe("apps/web track-theme (Design System Single Source of Truth)", () => {
  it("cubre el 100% de los tracks presentes en el catálogo .json (0 tracks huérfanos)", () => {
    const catalogTracks = new Set(CATALOG_CAPSULES.map((c) => c.trackType));
    const themeTracks = new Set(TRACK_VISUAL_META.map((t) => t.id));

    for (const track of catalogTracks) {
      expect(themeTracks.has(track)).toBe(true);
      const meta = getTrackVisualMeta(track);
      expect(meta.id).toBe(track);
      expect(meta.title.length).toBeGreaterThan(0);
      expect(meta.accent.length).toBeGreaterThan(0);
    }
    expect(TRACK_VISUAL_META.length).toBe(7);
  });

  it("retorna fallback seguro sin undefined para tracks inesperados", () => {
    const fallback = getTrackVisualMeta("unknown_track" as never);
    expect(fallback.id).toBe("fundamentos");
    expect(fallback.accent).toBe("blue");
  });
});
