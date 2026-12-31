/**
 * @adr ADR-0001, ADR-0002
 * @contract docs/arquitectura/diagramas/flujo-input-board-caret.md
 * Adaptador DOM -> KeyInputDTO (keydown, compositionstart/end y paste guard).
 */

import type { KeyInputDTO } from "@app-mecanografia/typing-engine";

export interface DomInputCallbacks {
  readonly onKeyInput: (dto: KeyInputDTO) => void;
  readonly onPhysicalKeyDown?: (code: string) => void;
  readonly onPhysicalKeyUp?: (code: string) => void;
}

export function attachDomInputAdapter(
  target: HTMLElement | Window,
  callbacks: DomInputCallbacks
): () => void {
  let isComposing = false;

  const handleKeyDown = (evt: Event) => {
    const e = evt as KeyboardEvent;
    callbacks.onPhysicalKeyDown?.(e.code);

    // Permitir atajos del navegador (ej. Ctrl+R, F5, F12) pero capturar Ctrl+Backspace y Space/Tab
    if ((e.ctrlKey || e.metaKey) && e.key !== "Backspace" && e.key.toLowerCase() !== "v") {
      return;
    }

    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "v") {
      e.preventDefault();
      callbacks.onKeyInput({
        physicalCode: e.code,
        key: "v",
        isComposing: false,
        isDeadKey: false,
        isPaste: true,
        timestampMs: performance.now()
      });
      return;
    }

    if (e.key === " " || e.key === "Backspace" || e.key === "Tab" || e.key === "Enter") {
      e.preventDefault();
    }

    callbacks.onKeyInput({
      physicalCode: e.code,
      key: e.key,
      isComposing: isComposing || e.isComposing,
      isDeadKey: e.key === "Dead",
      isPaste: false,
      timestampMs: performance.now(),
      ctrlKey: e.ctrlKey,
      altKey: e.altKey
    });
  };

  const handleKeyUp = (evt: Event) => {
    const e = evt as KeyboardEvent;
    callbacks.onPhysicalKeyUp?.(e.code);
  };

  const handleCompositionStart = () => {
    isComposing = true;
  };

  const handleCompositionEnd = (evt: Event) => {
    const e = evt as CompositionEvent;
    isComposing = false;
    if (e.data) {
      callbacks.onKeyInput({
        physicalCode: "ComposedIME",
        key: e.data,
        isComposing: false,
        isDeadKey: false,
        isPaste: false,
        timestampMs: performance.now()
      });
    }
  };

  const handlePaste = (evt: Event) => {
    evt.preventDefault();
    callbacks.onKeyInput({
      physicalCode: "PasteEvent",
      key: "",
      isComposing: false,
      isDeadKey: false,
      isPaste: true,
      timestampMs: performance.now()
    });
  };

  target.addEventListener("keydown", handleKeyDown);
  target.addEventListener("keyup", handleKeyUp);
  target.addEventListener("compositionstart", handleCompositionStart);
  target.addEventListener("compositionend", handleCompositionEnd);
  target.addEventListener("paste", handlePaste);

  return () => {
    target.removeEventListener("keydown", handleKeyDown);
    target.removeEventListener("keyup", handleKeyUp);
    target.removeEventListener("compositionstart", handleCompositionStart);
    target.removeEventListener("compositionend", handleCompositionEnd);
    target.removeEventListener("paste", handlePaste);
  };
}
