import { describe, expect, it } from "vitest";
import {
  buildLinkedInAddToProfileUrl,
  formatTrackLabel
} from "../src/utils/linkedin.js";

describe("LinkedIn Open Badges 3.0 Add-to-Profile helper (T-44)", () => {
  it("builds a valid LinkedIn certification URL with zero PII", () => {
    const url = buildLinkedInAddToProfileUrl({
      badgeId: "9889c8c1-66e4-46ac-8896-9c8d57976b84",
      trackType: "codigo",
      physicalStandard: "ISO",
      netWpm: 72.4,
      accuracyPct: 98.5,
      publicVerifyUrl: "https://app-mecanografia.dev/v1/badges/9889c8c1-66e4-46ac-8896-9c8d57976b84/verify",
      createTimeIso: "2026-12-31T20:00:00Z"
    });

    const parsed = new URL(url);
    expect(parsed.origin).toBe("https://www.linkedin.com");
    expect(parsed.pathname).toBe("/profile/add");
    expect(parsed.searchParams.get("startTask")).toBe("CERTIFICATION_NAME");
    expect(parsed.searchParams.get("organizationName")).toBe("APP-Mecanografia");
    expect(parsed.searchParams.get("issueYear")).toBe("2026");
    expect(parsed.searchParams.get("issueMonth")).toBe("12");
    expect(parsed.searchParams.get("certId")).toBe("9889c8c1-66e4-46ac-8896-9c8d57976b84");
    expect(parsed.searchParams.get("certUrl")).toContain("/v1/badges/9889c8c1-66e4-46ac-8896-9c8d57976b84/verify");
    expect(parsed.searchParams.get("name")).toContain("72 WPM");
    expect(parsed.searchParams.get("name")).toContain("ISO");
    expect(url.toLowerCase()).not.toContain("email");
  });

  it("formats known and fallback track labels", () => {
    expect(formatTrackLabel("ai_agents")).toBe("AI Agents (JSON/CLI)");
    expect(formatTrackLabel("custom_track")).toBe("custom_track");
  });
});
