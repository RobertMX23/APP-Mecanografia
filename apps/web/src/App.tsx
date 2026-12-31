/**
 * @adr ADR-0001, ADR-0002, ADR-0004
 * @contract docs/arquitectura/diagramas/user-happy-path.md
 * Landing Try-before-Login + Board < 16 ms + Teclado Visual ANSI/ISO/JIS + IndexedDB Guest.
 */

import { For, createSignal, onCleanup, onMount } from "solid-js";
import {
  ALL_SEED_CAPSULES,
  type SeedContentCapsule
} from "@app-mecanografia/content-packs";
import {
  SUPPORTED_LAYOUT_IDS,
  type PhysicalStandard
} from "@app-mecanografia/keyboard-layouts";
import {
  TypingSessionEngine,
  type ErrorPolicy,
  type KeyboardProfile,
  type SessionMetricsDTO,
  type SessionStatus
} from "@app-mecanografia/typing-engine";
import { BrowserClockAdapter } from "./adapters/browser-clock.js";
import { attachDomInputAdapter } from "./adapters/dom-input.js";
import {
  IndexedDbStorageAdapter,
  type StoredGuestSession
} from "./adapters/indexeddb-storage.js";
import { LiveHud } from "./components/LiveHud.js";
import { SessionSummary } from "./components/SessionSummary.js";
import { TypingBoard } from "./components/TypingBoard.js";
import { VisualKeyboard } from "./components/VisualKeyboard.js";

const INITIAL_METRICS: SessionMetricsDTO = {
  grossWpm: 0,
  netWpm: 0,
  accuracyPct: 100,
  avancePct: 0,
  currentStreak: 0,
  avgIkiMs: 0
};

export function App() {
  const [physical, setPhysical] = createSignal<PhysicalStandard>("ISO");
  const [layoutId, setLayoutId] = createSignal<string>("es-LA-qwerty");
  const [policy, setPolicy] = createSignal<ErrorPolicy>("flow");
  const [capsuleIdx, setCapsuleIdx] = createSignal<number>(0);

  const [graphemes, setGraphemes] = createSignal<readonly string[]>([]);
  const [charStates, setCharStates] = createSignal<readonly number[]>([]);
  const [caretIndex, setCaretIndex] = createSignal<number>(0);
  const [status, setStatus] = createSignal<SessionStatus>("READY");
  const [metrics, setMetrics] = createSignal<SessionMetricsDTO>(INITIAL_METRICS);
  const [shake, setShake] = createSignal<boolean>(false);
  const [pressedCode, setPressedCode] = createSignal<string | null>(null);

  const [lastSummary, setLastSummary] = createSignal<StoredGuestSession | null>(null);
  const [recentHistory, setRecentHistory] = createSignal<readonly StoredGuestSession[]>([]);

  const currentCapsule = (): SeedContentCapsule =>
    ALL_SEED_CAPSULES[capsuleIdx()] ?? ALL_SEED_CAPSULES[0]!;

  const clock = new BrowserClockAdapter();
  const storage = new IndexedDbStorageAdapter((saved) => {
    setLastSummary(saved);
    setRecentHistory((prev) => [saved, ...prev.slice(0, 9)]);
  });
  const engine = new TypingSessionEngine(clock, storage);

  const startCapsule = (idx = capsuleIdx()) => {
    setCapsuleIdx(idx);
    const cap = ALL_SEED_CAPSULES[idx] ?? ALL_SEED_CAPSULES[0]!;
    const profile: KeyboardProfile = {
      physical: physical(),
      layoutId: layoutId(),
      charsetMode: cap.charsetMode
    };
    const st = engine.loadSession(cap, profile, policy());
    setGraphemes(st.targetGraphemes);
    setCharStates(Array.from(st.charStates));
    setCaretIndex(st.caretIndex);
    setStatus(st.status);
    setMetrics(INITIAL_METRICS);
    setLastSummary(null);
    void storage.saveKeyboardProfile(profile);
  };

  onMount(() => {
    startCapsule(0);
    void storage.loadRecentSessions(10).then(setRecentHistory);

    const detach = attachDomInputAdapter(window, {
      onPhysicalKeyDown: (code) => setPressedCode(code),
      onPhysicalKeyUp: () => setPressedCode(null),
      onKeyInput: (dto) => {
        if (dto.key === "Escape") {
          startCapsule(capsuleIdx());
          return;
        }
        const res = engine.processKeyInput(dto);
        setStatus(res.status);
        setCaretIndex(res.nextCaretIndex);
        setMetrics(res.liveMetrics);
        if (res.mutatedIndex !== null && res.newCharState !== null) {
          setCharStates((prev) => {
            const next = prev.slice();
            next[res.mutatedIndex!] = res.newCharState!;
            return next;
          });
        }
        if (res.triggerShake) {
          setShake(false);
          requestAnimationFrame(() => setShake(true));
          setTimeout(() => setShake(false), 160);
        }
        if (res.status === "COMPLETED") {
          engine.finalizeSession();
        }
      }
    });

    onCleanup(detach);
  });

  return (
    <main class="app-shell">
      <header class="topbar">
        <div>
          <div class="brand-title">APP-Mecanografia</div>
          <div class="brand-sub">
            Try-before-Login · Motor Local-First &lt; 16 ms · ANSI / ISO / JIS · Unicode NFC &amp; ASCII
          </div>
        </div>

        <div class="controls-row">
          <span class="pill-guest">Guest Offline-First</span>

          <select
            aria-label="Estándar físico de teclado"
            value={physical()}
            onChange={(e) => {
              setPhysical(e.currentTarget.value as PhysicalStandard);
              startCapsule(capsuleIdx());
            }}
          >
            <option value="ISO">Teclado ISO (ES/EU)</option>
            <option value="ANSI">Teclado ANSI (US)</option>
            <option value="JIS">Teclado JIS (JP)</option>
          </select>

          <select
            aria-label="Distribución lógica"
            value={layoutId()}
            onChange={(e) => {
              setLayoutId(e.currentTarget.value);
              startCapsule(capsuleIdx());
            }}
          >
            <For each={SUPPORTED_LAYOUT_IDS}>
              {(id) => <option value={id}>{id}</option>}
            </For>
          </select>

          <select
            aria-label="Track y cápsula"
            value={capsuleIdx()}
            onChange={(e) => startCapsule(Number(e.currentTarget.value))}
          >
            <For each={ALL_SEED_CAPSULES}>
              {(cap, i) => (
                <option value={i()}>
                  [{cap.trackType}] {cap.title}
                </option>
              )}
            </For>
          </select>
        </div>
      </header>

      <LiveHud
        metrics={metrics}
        status={status}
        policy={policy}
        onPolicyChange={(p) => {
          setPolicy(p);
          startCapsule(capsuleIdx());
        }}
        onRestart={() => startCapsule(capsuleIdx())}
      />

      <TypingBoard
        capsule={currentCapsule}
        graphemes={graphemes}
        charStates={charStates}
        caretIndex={caretIndex}
        status={status}
        shake={shake}
      />

      <SessionSummary
        session={lastSummary}
        recentHistory={recentHistory}
        onRetry={() => startCapsule(capsuleIdx())}
        onNextCapsule={() => startCapsule((capsuleIdx() + 1) % ALL_SEED_CAPSULES.length)}
      />

      <VisualKeyboard
        physicalStandard={physical}
        layoutId={layoutId}
        pressedCode={pressedCode}
      />
    </main>
  );
}
