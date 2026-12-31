/**
 * @adr ADR-0001, ADR-0002, ADR-0004, ADR-0006
 * @contract docs/pm/sprint-03.5-catalogo-vistas.md
 * Product Shell refactorizado (SRP < 240 líneas): Sidebar 6 vistas + Catálogo .json Plug-and-Play.
 */

import { For, Match, Show, Switch, createMemo, createSignal, onCleanup, onMount } from "solid-js";
import {
  buildErrorDrillCapsule,
  type SeedContentCapsule,
  type TrackType
} from "@app-mecanografia/content-packs";
import {
  resolveCodeForChar,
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
import { CATALOG_CAPSULES } from "./catalog.js";
import { LiveHud } from "./components/LiveHud.js";
import { SessionSummary } from "./components/SessionSummary.js";
import { SidebarNav, type AppView } from "./components/SidebarNav.js";
import { TopBar, type UiTheme } from "./components/TopBar.js";
import { TypingBoard } from "./components/TypingBoard.js";
import { VisualKeyboard } from "./components/VisualKeyboard.js";
import { HomeView } from "./views/HomeView.js";
import { LibraryView } from "./views/LibraryView.js";
import { RoadmapView } from "./views/RoadmapView.js";
import { StatsView } from "./views/StatsView.js";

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

export function App() {
  const [activeView, setActiveView] = createSignal<AppView>("practica");
  const [openCustomInLibrary, setOpenCustomInLibrary] = createSignal(false);
  const [theme, setTheme] = createSignal<UiTheme>("dark");
  const [physical, setPhysical] = createSignal<PhysicalStandard>("ISO");
  const [layoutId, setLayoutId] = createSignal<string>("es-LA-qwerty");
  const [policy, setPolicy] = createSignal<ErrorPolicy>("flow");

  const [activeCapsule, setActiveCapsule] = createSignal<SeedContentCapsule>(
    CATALOG_CAPSULES[0]!
  );
  const [graphemes, setGraphemes] = createSignal<readonly string[]>([]);
  const [charStates, setCharStates] = createSignal<readonly number[]>([]);
  const [caretIndex, setCaretIndex] = createSignal<number>(0);
  const [status, setStatus] = createSignal<SessionStatus>("READY");
  const [metrics, setMetrics] = createSignal<SessionMetricsDTO>(INITIAL_METRICS);
  const [shake, setShake] = createSignal<boolean>(false);
  const [pressedCode, setPressedCode] = createSignal<string | null>(null);

  const [lastSummary, setLastSummary] = createSignal<StoredGuestSession | null>(null);
  const [recentHistory, setRecentHistory] = createSignal<readonly StoredGuestSession[]>([]);

  const trackCapsules = createMemo(() =>
    CATALOG_CAPSULES.filter((c) => c.trackType === activeCapsule().trackType)
  );

  const nextTargetCode = createMemo(() => {
    const ch = graphemes()[caretIndex()];
    if (!ch || status() === "COMPLETED" || status() === "SYNCING") return null;
    return resolveCodeForChar(ch, layoutId());
  });

  const sessionHeatmap = createMemo<ReadonlyMap<string, number> | null>(() => {
    const s = lastSummary();
    if (!s) return null;
    return new Map(s.slowKeys.map((k) => [k.code, k.avgIkiMs]));
  });

  const clock = new BrowserClockAdapter();
  const storage = new IndexedDbStorageAdapter((saved) => {
    setLastSummary(saved);
    setRecentHistory((prev) => [saved, ...prev.slice(0, 29)]);
  });
  const engine = new TypingSessionEngine(clock, storage);

  const applyTheme = (next: UiTheme) => {
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
  };

  const launchCapsule = (cap: SeedContentCapsule) => {
    setActiveCapsule(cap);
    setActiveView("practica");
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

  const selectTrack = (track: TrackType) => {
    const first = CATALOG_CAPSULES.find((c) => c.trackType === track);
    if (first) launchCapsule(first);
  };

  const startErrorDrill = (chars: readonly string[]) => {
    launchCapsule(buildErrorDrillCapsule(chars, activeCapsule()));
  };

  const nextCapsuleInCatalog = () => {
    const idx = CATALOG_CAPSULES.findIndex(
      (c) => c.capsuleId === activeCapsule().capsuleId
    );
    const next = CATALOG_CAPSULES[(idx + 1) % CATALOG_CAPSULES.length] ?? CATALOG_CAPSULES[0]!;
    launchCapsule(next);
  };

  onMount(() => {
    applyTheme("dark");
    launchCapsule(CATALOG_CAPSULES[0]!);
    void storage.loadRecentSessions(30).then(setRecentHistory);

    const detach = attachDomInputAdapter(window, {
      onPhysicalKeyDown: (code) => {
        if (activeView() === "practica") setPressedCode(code);
      },
      onPhysicalKeyUp: () => setPressedCode(null),
      onKeyInput: (dto) => {
        if (activeView() !== "practica") return;
        const tag = (document.activeElement as HTMLElement | null)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        if (dto.key === "Escape") {
          launchCapsule(activeCapsule());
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
    <div
      class={`app-layout${
        activeView() === "practica" && status() === "TYPING" ? " is-typing" : ""
      }`}
    >
      <SidebarNav
        activeView={activeView}
        onNavigate={(view) => {
          setOpenCustomInLibrary(false);
          setActiveView(view);
        }}
        sessionCount={() => recentHistory().length}
      />

      <main class="app-shell">
        <TopBar
          physical={physical}
          layoutId={layoutId}
          theme={theme}
          onPhysicalChange={(next) => {
            setPhysical(next);
            launchCapsule(activeCapsule());
          }}
          onLayoutChange={(next) => {
            setLayoutId(next);
            launchCapsule(activeCapsule());
          }}
          onThemeChange={applyTheme}
        />

        <Switch>
          <Match when={activeView() === "inicio"}>
            <HomeView
              capsules={CATALOG_CAPSULES}
              history={recentHistory}
              onSelectTrack={selectTrack}
              onOpenLibraryCustom={() => {
                setOpenCustomInLibrary(true);
                setActiveView("biblioteca");
              }}
              onOpenStats={() => setActiveView("estadisticas")}
            />
          </Match>

          <Match when={activeView() === "biblioteca"}>
            <LibraryView
              capsules={CATALOG_CAPSULES}
              initialShowCustom={openCustomInLibrary()}
              onStartCapsule={launchCapsule}
            />
          </Match>

          <Match when={activeView() === "estadisticas"}>
            <StatsView
              history={recentHistory}
              layoutId={layoutId}
              onPracticeErrors={startErrorDrill}
            />
          </Match>

          <Match when={activeView() === "medallas" || activeView() === "arcade"}>
            <RoadmapView
              mode={activeView() === "medallas" ? "medallas" : "arcade"}
              history={recentHistory}
              onGoPractice={() => setActiveView("practica")}
            />
          </Match>

          <Match when={activeView() === "practica"}>
            <nav class="tracks-bar" aria-label="Tracks de práctica">
              <div class="track-chips">
                <For each={TRACK_CHIPS}>
                  {(t) => (
                    <button
                      type="button"
                      class={`chip${
                        activeCapsule().trackType === t.id ? " active" : ""
                      }`}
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
                  value={activeCapsule().capsuleId}
                  onChange={(e) => {
                    const found = CATALOG_CAPSULES.find(
                      (c) => c.capsuleId === e.currentTarget.value
                    );
                    if (found) launchCapsule(found);
                  }}
                >
                  <For each={trackCapsules()}>
                    {(cap) => <option value={cap.capsuleId}>{cap.title}</option>}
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
                launchCapsule(activeCapsule());
              }}
              onRestart={() => launchCapsule(activeCapsule())}
            />

            <Show
              when={!lastSummary()}
              fallback={
                <SessionSummary
                  session={lastSummary}
                  layoutId={layoutId}
                  recentHistory={recentHistory}
                  onRetry={() => launchCapsule(activeCapsule())}
                  onNextCapsule={nextCapsuleInCatalog}
                  onPracticeErrors={startErrorDrill}
                />
              }
            >
              <TypingBoard
                capsule={activeCapsule}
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
          </Match>
        </Switch>
      </main>
    </div>
  );
}
