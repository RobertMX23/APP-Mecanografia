/**
 * @adr ADR-0002
 * @contract docs/arquitectura/diagramas/flujo-input-board-caret.md
 * @nfr NFR-01 (<16ms granular DOM update + GPU translate3d caret + Ghost Caret in rAF)
 */

import { For, Show, createEffect, onCleanup } from "solid-js";
import type { SeedContentCapsule } from "@app-mecanografia/content-packs";
import {
  CharStateCode,
  sampleGhostCaretIndex,
  type GhostTrackDTO,
  type SessionStatus
} from "@app-mecanografia/typing-engine";

const DELIMITERS = new Set(["{", "}", "[", "]", "(", ")", "<", ">", ";", ":", '"', "'"]);

export interface TypingBoardProps {
  readonly capsule: () => SeedContentCapsule;
  readonly graphemes: () => readonly string[];
  readonly charStates: () => readonly number[];
  readonly caretIndex: () => number;
  readonly status: () => SessionStatus;
  readonly shake: () => boolean;
  readonly ghostTrack?: () => GhostTrackDTO | null;
  readonly ghostEnabled?: () => boolean;
  readonly onToggleGhost?: () => void;
}

export function TypingBoard(props: TypingBoardProps) {
  let textContainerRef: HTMLDivElement | undefined;
  let caretRef: HTMLDivElement | undefined;
  let ghostCaretRef: HTMLDivElement | undefined;
  const charRefs: Array<HTMLSpanElement | undefined> = [];

  const positionCaretElement = (el: HTMLDivElement | undefined, idx: number) => {
    if (!el) return;
    const total = props.graphemes().length;
    const clamped = Math.max(0, Math.min(idx, total));
    const targetSpan = charRefs[clamped] ?? charRefs[Math.max(0, clamped - 1)];
    if (!targetSpan) {
      el.style.transform = "translate3d(0px, 4px, 0px)";
      return;
    }
    const x =
      clamped < total
        ? targetSpan.offsetLeft
        : targetSpan.offsetLeft + targetSpan.offsetWidth;
    const y = targetSpan.offsetTop + 4;
    el.style.transform = `translate3d(${x}px, ${y}px, 0px)`;
  };

  createEffect(() => {
    const idx = props.caretIndex();
    if (!textContainerRef || !caretRef) return;
    positionCaretElement(caretRef, idx);
  });

  // T-41: Ghost Caret runs exclusively in requestAnimationFrame via GPU translate3d
  // (0 SolidJS reactive updates per frame -> preserves NFR-01 < 16 ms keydown budget).
  createEffect(() => {
    const enabled = Boolean(props.ghostEnabled?.());
    const ghost = props.ghostTrack?.() ?? null;
    const st = props.status();

    if (!enabled || !ghost) return;
    if (st === "READY") {
      positionCaretElement(ghostCaretRef, 0);
      return;
    }
    if (st !== "TYPING") return;

    const startMs = performance.now();
    let rafId = 0;
    let lastGhostIdx = -1;

    const tick = (now: number) => {
      const gIdx = sampleGhostCaretIndex(ghost, now - startMs);
      if (gIdx !== lastGhostIdx) {
        lastGhostIdx = gIdx;
        positionCaretElement(ghostCaretRef, gIdx);
      }
      if (gIdx < props.graphemes().length) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    onCleanup(() => cancelAnimationFrame(rafId));
  });

  const getCharClass = (idx: number, ch: string) => {
    const st = props.charStates()[idx] ?? CharStateCode.PENDING;
    const isCode = props.capsule().syntaxHint !== "plain";
    const parts = ["char"];
    if (isCode && DELIMITERS.has(ch)) parts.push("delim");
    if (st === CharStateCode.CORRECT) parts.push("correct");
    else if (st === CharStateCode.ERROR) parts.push("error");
    else if (st === CharStateCode.CORRECTED) parts.push("corrected");
    if (idx === props.caretIndex()) parts.push("active");
    return parts.join(" ");
  };

  return (
    <section
      class={`board-card${props.shake() ? " shake" : ""}`}
      tabIndex={0}
      aria-label="Tablero de mecanografía"
    >
      <div class="board-meta">
        <span>
          <strong>{props.capsule().title}</strong> · Track: <code>{props.capsule().trackType}</code> ·{" "}
          <code>{props.capsule().charsetMode.toUpperCase()}</code>
        </span>
        <div class="board-meta-right">
          <Show when={props.onToggleGhost}>
            <button
              type="button"
              class={`btn ghost-toggle${props.ghostEnabled?.() ? " active" : ""}`}
              onClick={props.onToggleGhost}
              title="Activar o pausar Ghost Caret asíncrono (T-41)"
            >
              {props.ghostEnabled?.()
                ? `👻 ${props.ghostTrack?.()?.label ?? "Ghost"}`
                : "👻 Ghost: Off"}
            </button>
          </Show>
          <span>
            Estado: <code>{props.status()}</code>
          </span>
        </div>
      </div>

      <div class="board-text" ref={textContainerRef}>
        <Show when={props.ghostEnabled?.() && props.ghostTrack?.()}>
          <div class="caret-bar ghost-caret" ref={ghostCaretRef} aria-hidden="true" />
        </Show>
        <div class="caret-bar" ref={caretRef} />
        <For each={props.graphemes()}>
          {(ch, idx) => (
            <span
              ref={(el) => {
                charRefs[idx()] = el;
              }}
              class={getCharClass(idx(), ch)}
            >
              {ch === "\n" ? "↵\n" : ch}
            </span>
          )}
        </For>
      </div>
    </section>
  );
}
