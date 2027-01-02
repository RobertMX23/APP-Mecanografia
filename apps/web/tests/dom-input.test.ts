import { describe, expect, it } from "vitest";
import { isEditableTarget } from "../src/adapters/dom-input.js";

describe("BUG-017 regression: dom-input must never block Backspace/Space/Paste in form controls", () => {
  it("identifies INPUT, TEXTAREA, SELECT, and contentEditable elements as editable", () => {
    expect(isEditableTarget({ tagName: "INPUT" } as unknown as EventTarget)).toBe(true);
    expect(isEditableTarget({ tagName: "textarea" } as unknown as EventTarget)).toBe(true);
    expect(isEditableTarget({ tagName: "SELECT" } as unknown as EventTarget)).toBe(true);
    expect(
      isEditableTarget({ tagName: "DIV", isContentEditable: true } as unknown as EventTarget)
    ).toBe(true);
  });

  it("allows normal typing capture on non-editable targets (board/body/div)", () => {
    expect(isEditableTarget({ tagName: "DIV", isContentEditable: false } as unknown as EventTarget)).toBe(false);
    expect(isEditableTarget({ tagName: "BODY" } as unknown as EventTarget)).toBe(false);
    expect(isEditableTarget(null)).toBe(false);
  });
});
