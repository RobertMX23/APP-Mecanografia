/**
 * @adr ADR-0002
 * @contract docs/arquitectura/diagramas/flujo-input-board-caret.md
 * @nfr NFR-01 (<16ms granular DOM update + translate3d caret)
 */

import { For, createEffect } from "solid-js";
import type { SeedContentCapsule } from "@app-mecanografia/content-packs";
import { CharStateCode, type SessionStatus } from "@app-mecanografia/typing-engine";

const DELIMITERS = new Set(["{", "}", "[", "]", "(", ")", "<", ">", ";", ":", '"', "'"]);

export interface TypingBoardProps {
  readonly capsule: () => SeedContentCapsule;
  readonly graphemes: () => readonly string[];
  readonly charStates: () => readonly number[];
  readonly caretIndex: () => number;
  readonly status: () => SessionStatus;
  readonly shake: () => boolean;
}

export function TypingBoard(props: TypingBoardProps) {
  let textContainerRef: HTMLDivElement | undefined;
  let caretRef: HTMLDivElement | undefined;
  const charRefs: Array<HTMLSpanElement | undefined> = [];

  createEffect(() => {
    const idx = props.caretIndex();
    const container = textContainerRef;
    const caretEl = caretRef;
    if (!container || !caretEl) return;

    const targetSpan = charRefs[idx] ?? charRefs[Math.max(0, idx - 1)];
    if (!targetSpan) {
      caretEl.style.transform = "translate3d(0px, 4px, 0px)";
      return;
    }

    const x =
      idx < props.graphemes().length
        ? targetSpan.offsetLeft
        : targetSpan.offsetLeft + targetSpan.offsetWidth;
    const y = targetSpan.offsetTop + 4;
    caretEl.style.transform = `translate3d(${x}px, ${y}px, 0px)`;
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
        <span>
          Estado: <code>{props.status()}</code>
        </span>
      </div>

      <div class="board-text" ref={textContainerRef}>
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
