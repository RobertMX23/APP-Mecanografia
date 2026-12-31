/**
 * @adr ADR-0001, ADR-0002, ADR-0004
 * @contract docs/arquitectura/diagramas/user-happy-path.md
 * Sprint 2.5 UX/UI: single-screen 100vh, chips de Track, 3 temas, Modo Foco, tecla objetivo y Heatmap IKI.
 */

import { For, Show, createMemo, createSignal, onCleanup, onMount } from "solid-js";
import {
  ALL_SEED_CAPSULES,
  type SeedContentCapsule,
  type TrackType
} from "@app-mecanografia/content-packs";
import {
  resolveCodeForChar,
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

type UiTheme = "dark" | "light" | "terminal";

const TRACK_CHIPS: ReadonlyArray<{ readonly id: TrackType; readonly label: string }> = [
  { id: "fundamentos", label: "Fundamentos" },
  { id: "positivo", label: "Positivo" },
  { id: "poesia", label: "Poesía" },
  { id: "correo", label: "Correos" },
  { id: "codigo", label: "Código (C/C++/Lisp)" },
  { id: "ai_agents", label: "AI Agents (JSON/CLI)" }
];

const INITIAL_METRICS: SessionMetricsDTO = {
  grossWpm: 0,
  netWpm: 0,
  cpm: 0,
  accuracyPct: 100,
  avancePct: 0,
  currentStreak: 0,
  avgIkiMs: 0,
  correctedErrors: 0,
  uncorrectedErrors: 0
};

function buildErrorDrillCapsule(
  errorChars: readonly string[],
  baseCapsule: SeedContentCapsule
): SeedContentCapsule {
  const unique = [...new Set(errorChars.filter((c) => c !== "\n"))];
  const pool = unique.length > 0 ? unique : ["f", "j"];
  const groups: string[] = [];
  for (let round = 0; round < 3; round++) {
    for (const ch of pool) {
      if (ch === " ") {
        groups.push("f j");
      } else {
        groups.push(`${ch}${ch}${ch}`);
      }
    }
    if (pool.length >= 2) {
      groups.push(pool.slice(0, 4).join(""));
    }
  }
  const rawTextNfc = groups.join(" ").trim();
  return {
    capsuleId: `drill-${Date.now()}`,
    title: `Repaso dirigido (${pool.map((c) => (c === " " ? "Espacio" : c)).join(", ")})`,
    trackType: baseCapsule.trackType,
    language: baseCapsule.language,
    charsetMode: baseCapsule.charsetMode,
    validateNewlines: false,
    difficultyLevel: baseCapsule.difficultyLevel,
    syntaxHint: "plain",
    rawTextNfc
  };
}

export function App() {
  const [theme, setTheme] = createSignal<UiTheme>("dark");
  const [physical, setPhysical] = createSignal<PhysicalStandard>("ISO");
  const [layoutId, setLayoutId] = createSignal<string>("es-LA-qwerty");
  const [policy, setPolicy] = createSignal<ErrorPolicy>("flow");
  const [capsuleIdx, setCapsuleIdx] = createSignal<number>(0);
  const [drillCapsule, setDrillCapsule] = createSignal<SeedContentCapsule | null>(null);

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
    drillCapsule() ?? ALL_SEED_CAPSULES[capsuleIdx()] ?? ALL_SEED_CAPSULES[0]!;

  const activeTrack = () => currentCapsule().trackType;

  const trackCapsules = createMemo(() =>
    ALL_SEED_CAPSULES.map((cap, idx) => ({ cap, idx })).filter(
      (x) => x.cap.trackType === activeTrack()
    )
  );

  const nextTargetCode = createMemo(() => {
    const ch = graphemes()[caretIndex()];
    if (!ch || status() === "COMPLETED" || status() === "SYNCING") return null;
    return resolveCodeForChar(ch, layoutId());
  });

  const sessionHeatmap = createMemo<ReadonlyMap<string, number> | null>(() => {
    const s = lastSummary();
    if (!s) return null;
    const map = new Map<string, number>();
    for (const k of s.slowKeys) {
      map.set(k.code, k.avgIkiMs);
    }
    return map;
  });

  const clock = new BrowserClockAdapter();
  const storage = new IndexedDbStorageAdapter((saved) => {
    setLastSummary(saved);
    setRecentHistory((prev) => [saved, ...prev.slice(0, 9)]);
  });
  const engine = new TypingSessionEngine(clock, storage);

  const applyTheme = (next: UiTheme) => {
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
  };

  const loadCapsuleSession = (cap: SeedContentCapsule) => {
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

  const startCapsule = (idx = capsuleIdx()) => {
    setDrillCapsule(null);
    setCapsuleIdx(idx);
    const cap = ALL_SEED_CAPSULES[idx] ?? ALL_SEED_CAPSULES[0]!;
    loadCapsuleSession(cap);
  };

  const startErrorDrill = (chars: readonly string[]) => {
    const drill = buildErrorDrillCapsule(chars, currentCapsule());
    setDrillCapsule(drill);
    loadCapsuleSession(drill);
  };

  const selectTrack = (track: TrackType) => {
    const firstIdx = ALL_SEED_CAPSULES.findIndex((c) => c.trackType === track);
    if (firstIdx !== -1) startCapsule(firstIdx);
  };

  onMount(() => {
    applyTheme("dark");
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
        if (res.nextCaretIndex < res.prevCaretIndex) {
          setCharStates(Array.from(engine.getState().charStates));
        } else if (res.mutatedIndex !== null && res.newCharState !== null) {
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
    <main class={`app-shell${status() === "TYPING" ? " is-typing" : ""}`}>
      <header class="topbar">
        <div>
          <div class="brand-title">APP-Mecanografia</div>
          <div class="brand-sub">
            Local-First &lt; 16 ms · ANSI / ISO / JIS · Unicode NFC &amp; ASCII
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
            <option value="ISO">Teclado ISO</option>
            <option value="ANSI">Teclado ANSI</option>
            <option value="JIS">Teclado JIS</option>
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
            aria-label="Tema visual"
            value={theme()}
            onChange={(e) => applyTheme(e.currentTarget.value as UiTheme)}
          >
            <option value="dark">Tema Oscuro</option>
            <option value="light">Tema Claro</option>
            <option value="terminal">Tema Terminal</option>
          </select>
        </div>
      </header>

      <nav class="tracks-bar" aria-label="Tracks de práctica">
        <div class="track-chips">
          <For each={TRACK_CHIPS}>
            {(t) => (
              <button
                type="button"
                class={`chip${activeTrack() === t.id ? " active" : ""}`}
                onClick={() => selectTrack(t.id)}
              >
                {t.label}
              </button>
            )}
          </For>
        </div>

        <Show when={trackCapsules().length > 1}>
          <select
            aria-label="Cápsula del track"
            value={capsuleIdx()}
            onChange={(e) => startCapsule(Number(e.currentTarget.value))}
          >
            <For each={trackCapsules()}>
              {(item) => <option value={item.idx}>{item.cap.title}</option>}
            </For>
          </select>
        </Show>
      </nav>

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

      <Show
        when={!lastSummary()}
        fallback={
          <SessionSummary
            session={lastSummary}
            layoutId={layoutId}
            recentHistory={recentHistory}
            onRetry={() => {
              const activeDrill = drillCapsule();
              if (activeDrill) loadCapsuleSession(activeDrill);
              else startCapsule(capsuleIdx());
            }}
            onNextCapsule={() =>
              startCapsule((capsuleIdx() + 1) % ALL_SEED_CAPSULES.length)
            }
            onPracticeErrors={startErrorDrill}
          />
        }
      >
        <TypingBoard
          capsule={currentCapsule}
          graphemes={graphemes}
          charStates={charStates}
          caretIndex={caretIndex}
          status={status}
          shake={shake}
        />
      </Show>

      <VisualKeyboard
        physicalStandard={physical}
        layoutId={layoutId}
        pressedCode={pressedCode}
        targetCode={nextTargetCode}
        heatmap={sessionHeatmap}
      />
    </main>
  );
}
