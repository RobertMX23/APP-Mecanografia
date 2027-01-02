/**
 * @adr ADR-0002
 * @contract docs/arquitectura/diagramas/flujo-input-board-caret.md
 * @nfr NFR-01 (<16ms granular DOM update + GPU translate3d caret + upper-lane Ghost marker in rAF)
 */

import { For, Show, createEffect, createSignal, onCleanup } from "solid-js";
import type { SeedContentCapsule } from "@app-mecanografia/content-packs";
import {
  CharStateCode,
  sampleGhostCaretIndex,
  type GhostTrackDTO,
  type SessionStatus
} from "@app-mecanografia/typing-engine";

const DELIMITERS = new Set(["{", "}", "[", "]", "(", ")", "<", ">", ";", ":", '"', "'"]);

export type GhostMode = "off" | "personal" | "pacer45" | "pacer60";

export interface TypingBoardProps {
  readonly capsule: () => SeedContentCapsule;
  readonly graphemes: () => readonly string[];
  readonly charStates: () => readonly number[];
  readonly caretIndex: () => number;
  readonly status: () => SessionStatus;
  readonly shake: () => boolean;
  readonly ghostTrack?: () => GhostTrackDTO | null;
  readonly ghostMode?: () => GhostMode;
  readonly personalRecordWpm?: () => number | null;
  readonly onGhostModeChange?: (mode: GhostMode) => void;
}

export function TypingBoard(props: TypingBoardProps) {
  const [showTranslation, setShowTranslation] = createSignal(true);
  let textContainerRef: HTMLDivElement | undefined;
  let caretRef: HTMLDivElement | undefined;
  let ghostMarkerRef: HTMLDivElement | undefined;
  const charRefs: Array<HTMLSpanElement | undefined> = [];

  const getCharCoordinates = (idx: number): { x: number; y: number } => {
    const total = props.graphemes().length;
    const clamped = Math.max(0, Math.min(idx, total));
    const targetSpan = charRefs[clamped] ?? charRefs[Math.max(0, clamped - 1)];
    if (!targetSpan) return { x: 0, y: 0 };
    const x =
      clamped < total
        ? targetSpan.offsetLeft
        : targetSpan.offsetLeft + targetSpan.offsetWidth;
    return { x, y: targetSpan.offsetTop };
  };

  const positionMainCaret = (idx: number) => {
    if (!caretRef) return;
    const { x, y } = getCharCoordinates(idx);
    caretRef.style.transform = `translate3d(${x}px, ${y + 4}px, 0px)`;
  };

  // UX-10: Upper-lane Ghost marker floats above the text line (y - 22px)
  // so it never collides with the user's blue caret or red error underlines.
  const positionGhostMarker = (idx: number) => {
    if (!ghostMarkerRef) return;
    const { x, y } = getCharCoordinates(idx);
    ghostMarkerRef.style.transform = `translate3d(${Math.max(0, x - 9)}px, ${y - 22}px, 0px)`;
  };

  createEffect(() => {
    const idx = props.caretIndex();
    if (!textContainerRef || !caretRef) return;
    positionMainCaret(idx);
  });

  // T-41 + UX-10: Ghost marker runs exclusively in requestAnimationFrame via GPU translate3d
  // (0 SolidJS reactive updates per frame -> preserves NFR-01 < 16 ms keydown budget).
  createEffect(() => {
    const mode = props.ghostMode?.() ?? "off";
    const ghost = props.ghostTrack?.() ?? null;
    const st = props.status();

    if (mode === "off" || !ghost) return;
    if (st === "READY") {
      positionGhostMarker(0);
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
        positionGhostMarker(gIdx);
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
          <Show when={props.onGhostModeChange}>
            <select
              class={`ghost-select${(props.ghostMode?.() ?? "off") !== "off" ? " active" : ""}`}
              aria-label="Modo Ghost"
              value={props.ghostMode?.() ?? "off"}
              onChange={(e) => props.onGhostModeChange?.(e.currentTarget.value as GhostMode)}
            >
              <option value="off">👻 Ghost: Desactivado</option>
              <option value="personal">
                {props.personalRecordWpm?.() !== null && props.personalRecordWpm?.() !== undefined
                  ? `🏆 Tu récord (${props.personalRecordWpm?.()?.toFixed(0)} WPM)`
                  : "🏆 Tu récord (sin marca aún · Pacer 45)"}
              </option>
              <option value="pacer45">👻 Pacer 45 WPM</option>
              <option value="pacer60">⚡ Pacer 60 WPM</option>
            </select>
          </Show>
          <span>
            Estado: <code>{props.status()}</code>
          </span>
        </div>
      </div>

      <div class="board-text" ref={textContainerRef}>
        <Show when={(props.ghostMode?.() ?? "off") !== "off" && props.ghostTrack?.()}>
          <div class="ghost-marker" ref={ghostMarkerRef} aria-hidden="true">
            <span class="ghost-badge">👻</span>
            <span class="ghost-pin" />
          </div>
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

      <Show when={props.capsule().parallelTranslation}>
        {(translation) => (
          <div class="bilingual-hint-box" aria-label="Traducción paralela bilingüe">
            <div class="bilingual-hint-header">
              <span class="mode-tag cyan">🌐 Pista Bilingüe (ES ↔ EN)</span>
              <button
                class="btn"
                type="button"
                onClick={() => setShowTranslation((v) => !v)}
              >
                {showTranslation() ? "Ocultar traducción" : "Mostrar traducción"}
              </button>
            </div>
            <Show when={showTranslation()}>
              <p class="bilingual-hint-text">{translation()}</p>
            </Show>
          </div>
        )}
      </Show>
    </section>
  );
}
