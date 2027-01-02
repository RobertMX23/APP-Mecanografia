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
  buildGhostFromKeystrokes,
  buildPacerGhost,
  evaluateGhostOutcome,
  shouldUpdatePersonalRecord,
  type ErrorPolicy,
  type GhostOutcomeDTO,
  type GhostTrackDTO,
  type KeyboardProfile,
  type SessionMetricsDTO,
  type SessionStatus
} from "@app-mecanografia/typing-engine";
import { BrowserClockAdapter } from "./adapters/browser-clock.js";
import { attachDomInputAdapter } from "./adapters/dom-input.js";
import {
  API_BASE_URL,
  clearStoredAuthSession,
  loadStoredAuthSession,
  type AuthSession
} from "./adapters/firebase-auth.js";
import {
  HttpSyncAdapter,
  type CertificationChallengeDTO,
  type RemoteDashboardDTO
} from "./adapters/http-sync.js";
import {
  IndexedDbStorageAdapter,
  type StoredGuestSession
} from "./adapters/indexeddb-storage.js";
import {
  evaluateEntitlement,
  isTrackAllowedForRole,
  type FeatureKey,
  type UserRole
} from "./auth/entitlements.js";
import { CATALOG_CAPSULES } from "./catalog.js";
import { AuthModal } from "./components/AuthModal.js";
import { LiveHud } from "./components/LiveHud.js";
import { SessionSummary } from "./components/SessionSummary.js";
import { SidebarNav, type AppView } from "./components/SidebarNav.js";
import {
  resolveNextRecommendedCapsule,
  resolvePracticeNavigationAction
} from "./utils/practice-navigation.js";
import {
  COUNTDOWN_STEP_MS,
  advanceReadyGateCountdown,
  cancelReadyGateCountdown,
  createInitialReadyGate,
  resolveReadyGateKey,
  startReadyGateCountdown,
  type ReadyGateState
} from "./utils/ready-gate.js";
import { TopBar, type UiTheme } from "./components/TopBar.js";
import { TypingBoard, type GhostMode } from "./components/TypingBoard.js";
import { VisualKeyboard } from "./components/VisualKeyboard.js";
import { ArcadeView } from "./views/ArcadeView.js";
import { BadgesView, type CertificationFeedback } from "./views/BadgesView.js";
import { HomeView } from "./views/HomeView.js";
import { LandingView } from "./views/LandingView.js";
import { LibraryView } from "./views/LibraryView.js";
import { OrgAnalyticsView } from "./views/OrgAnalyticsView.js";
import { StatsView } from "./views/StatsView.js";

const TRACK_CHIPS: ReadonlyArray<{ readonly id: TrackType; readonly label: string }> = [
  { id: "fundamentos", label: "Fundamentos" },
  { id: "positivo", label: "Positivo" },
  { id: "poesia", label: "Poesía" },
  { id: "correo", label: "Correos" },
  { id: "codigo", label: "Código (C/C++/Lisp)" },
  { id: "ai_agents", label: "AI Agents (JSON/CLI)" },
  { id: "noticias", label: "Bilingüe (ES↔EN)" }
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
  const initialAuth = loadStoredAuthSession();
  const [enteredApp, setEnteredApp] = createSignal<boolean>(initialAuth !== null);
  const [activeView, setActiveView] = createSignal<AppView>(
    initialAuth !== null ? "inicio" : "practica"
  );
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
  const [authUser, setAuthUser] = createSignal<AuthSession | null>(initialAuth);
  const [authModalOpen, setAuthModalOpen] = createSignal(false);
  const [authGateReason, setAuthGateReason] = createSignal<string | null>(null);
  const [syncNotice, setSyncNotice] = createSignal<string | null>(null);
  const [remoteDashboard, setRemoteDashboard] = createSignal<RemoteDashboardDTO | null>(null);
  const [ghostMode, setGhostMode] = createSignal<GhostMode>("personal");
  const [ghostVersion, setGhostVersion] = createSignal<number>(0);
  const [lastGhostOutcome, setLastGhostOutcome] = createSignal<GhostOutcomeDTO | null>(null);
  const [activeChallenge, setActiveChallenge] = createSignal<CertificationChallengeDTO | null>(null);
  const [certBusy, setCertBusy] = createSignal<boolean>(false);
  const [practiceSuggestion, setPracticeSuggestion] = createSignal<string | null>(null);
  const loadCountdownPref = (): boolean => {
    try {
      const raw = window.localStorage.getItem("app_mecanografia_countdown_v1");
      return raw === null ? true : raw === "true";
    } catch {
      return true;
    }
  };
  const [countdownEnabled, setCountdownEnabled] = createSignal<boolean>(loadCountdownPref());
  const [readyGate, setReadyGate] = createSignal<ReadyGateState>(
    createInitialReadyGate(countdownEnabled())
  );
  let countdownTimerId: number | null = null;

  const clearCountdownTimer = () => {
    if (countdownTimerId !== null) {
      window.clearTimeout(countdownTimerId);
      countdownTimerId = null;
    }
  };

  const resetReadyGate = () => {
    clearCountdownTimer();
    setReadyGate(cancelReadyGateCountdown(countdownEnabled()));
  };

  const triggerReadyGateCountdown = () => {
    clearCountdownTimer();
    const started = startReadyGateCountdown(readyGate());
    setReadyGate(started);
    if (started.phase !== "COUNTDOWN") return;

    const scheduleStep = () => {
      countdownTimerId = window.setTimeout(() => {
        countdownTimerId = null;
        const next = advanceReadyGateCountdown(readyGate());
        setReadyGate(next);
        if (next.phase === "COUNTDOWN") {
          scheduleStep();
        }
      }, COUNTDOWN_STEP_MS);
    };
    scheduleStep();
  };

  const toggleCountdownPreference = () => {
    const nextVal = !countdownEnabled();
    setCountdownEnabled(nextVal);
    try {
      window.localStorage.setItem("app_mecanografia_countdown_v1", String(nextVal));
    } catch {
      // ignore storage errors
    }
    clearCountdownTimer();
    setReadyGate(createInitialReadyGate(nextVal));
  };

  const lessonProgressLabel = createMemo(() => {
    const cap = activeCapsule();
    const list = CATALOG_CAPSULES.filter((c) => c.trackType === cap.trackType);
    const idx = list.findIndex((c) => c.capsuleId === cap.capsuleId);
    const pos = idx >= 0 ? ` (${idx + 1}/${list.length})` : "";
    return `Lección sugerida · ${cap.trackType}${pos}`;
  });
  const [certFeedback, setCertFeedback] = createSignal<CertificationFeedback | null>(null);

  type StoredGhostRecord = GhostTrackDTO & {
    readonly accuracyPct?: number;
    readonly elapsedMs?: number;
    readonly savedAtIso?: string;
  };

  const ghostStorageKey = () =>
    `app_mecanografia_ghosts_v1:${authUser()?.uid ?? "guest"}`;
  const loadSavedGhostsMap = (): Record<string, StoredGhostRecord> => {
    try {
      const raw = window.localStorage.getItem(ghostStorageKey());
      return raw ? (JSON.parse(raw) as Record<string, StoredGhostRecord>) : {};
    } catch {
      return {};
    }
  };
  const loadSavedGhost = (capsuleId: string): StoredGhostRecord | null => {
    return loadSavedGhostsMap()[capsuleId] ?? null;
  };
  const savePersonalGhost = (ghost: StoredGhostRecord) => {
    try {
      const map = loadSavedGhostsMap();
      const prev = map[ghost.capsuleId];
      if (!prev || ghost.netWpm > prev.netWpm) {
        map[ghost.capsuleId] = ghost;
        window.localStorage.setItem(ghostStorageKey(), JSON.stringify(map));
        setGhostVersion((v) => v + 1);
      }
    } catch {
      // ignore quota errors in private mode
    }
  };

  const personalRecordWpm = createMemo<number | null>(() => {
    ghostVersion();
    authUser();
    const saved = loadSavedGhost(activeCapsule().capsuleId);
    return saved && saved.keyframes.length >= 2 ? saved.netWpm : null;
  });

  // BUG-018: On first attempt (no personal record saved for this user & capsule),
  // mode="personal" MUST return null (0 ghost on screen). Pacer only runs if user selects pacer45/pacer60.
  const activeGhostTrack = createMemo<GhostTrackDTO | null>(() => {
    ghostVersion();
    authUser();
    const mode = ghostMode();
    if (mode === "off") return null;
    const cap = activeCapsule();
    if (mode === "pacer45") return buildPacerGhost(cap.capsuleId, graphemes().length, 45);
    if (mode === "pacer60") return buildPacerGhost(cap.capsuleId, graphemes().length, 60);
    const saved = loadSavedGhost(cap.capsuleId);
    return saved && saved.keyframes.length >= 2 ? saved : null;
  });

  const userRole = (): UserRole => (authUser() !== null ? "registered" : "guest");

  const openAuthModal = (reason: string | null = null) => {
    setAuthGateReason(reason);
    setAuthModalOpen(true);
  };

  const checkFeatureGate = (feature: FeatureKey): boolean => {
    const decision = evaluateEntitlement(userRole(), feature, recentHistory().length);
    if (!decision.allowed) {
      openAuthModal(decision.reason);
      return false;
    }
    return true;
  };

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
  const httpSync = new HttpSyncAdapter({
    baseUrl: API_BASE_URL,
    getAuthToken: () => authUser()?.idToken ?? null
  });
  const handleSessionExpired = () => {
    clearStoredAuthSession();
    setAuthUser(null);
    setRemoteDashboard(null);
    setSyncNotice(null);
    openAuthModal(
      "Tu sesión expiró o el servidor se reinició. Vuelve a iniciar sesión para cargar y guardar tu avance en PostgreSQL."
    );
  };

  const refreshRemoteDashboard = async () => {
    if (!authUser()) {
      setRemoteDashboard(null);
      return;
    }
    const res = await httpSync.fetchDashboard();
    if (res.status === 401) {
      handleSessionExpired();
      return;
    }
    if (res.ok && res.dashboard) {
      setRemoteDashboard(res.dashboard);
      // BUG-012: hidratar recentHistory (Estadísticas + Inicio) desde PostgreSQL
      const remoteRows = res.dashboard.recent_sessions ?? [];
      if (remoteRows.length > 0) {
        setRecentHistory((prevLocal) => {
          const byId = new Map<string, StoredGuestSession>();
          for (const item of prevLocal) {
            byId.set(item.summary.sessionId, item);
          }
          for (const r of remoteRows) {
            if (!byId.has(r.session_id)) {
              byId.set(r.session_id, {
                summary: {
                  sessionId: r.session_id,
                  capsuleId: r.capsule_id,
                  status: "COMPLETED",
                  grossWpm: r.gross_wpm,
                  netWpm: r.net_wpm,
                  cpm: Math.round(r.net_wpm * 5),
                  accuracyPct: r.accuracy_pct,
                  avancePct: 100,
                  correctedErrors: 0,
                  uncorrectedErrors: 0,
                  integrityScore: r.integrity_score,
                  isCertifiable: r.is_certifiable,
                  totalKeystrokes: 0,
                  elapsedMs: 0
                },
                savedAtIso: r.create_time,
                synced: true,
                slowKeys: [],
                errorChars: []
              });
            }
          }
          return [...byId.values()]
            .sort((a, b) => b.savedAtIso.localeCompare(a.savedAtIso))
            .slice(0, 30);
        });
      }
    }
  };

  const storage = new IndexedDbStorageAdapter((saved) => {
    setLastSummary(saved);
    setRecentHistory((prev) => [saved, ...prev.slice(0, 29)]);
    // T-41 + UX-09/UX-10 (SoC): evaluar carrera contra Ghost activo y persistencia del récord personal por separado
    const outcome =
      ghostMode() !== "off"
        ? evaluateGhostOutcome(
            saved.summary.netWpm,
            saved.summary.accuracyPct,
            activeGhostTrack(),
            authUser() !== null
          )
        : null;
    setLastGhostOutcome(outcome);
    if (
      shouldUpdatePersonalRecord(
        saved.summary.netWpm,
        saved.summary.accuracyPct,
        personalRecordWpm()
      )
    ) {
      const events = engine.getState().keystrokes;
      if (events.length >= 2) {
        const personalGhost = buildGhostFromKeystrokes(
          saved.summary.capsuleId,
          saved.summary.netWpm,
          events,
          `Tu récord (${saved.summary.netWpm.toFixed(0)} WPM)`
        );
        savePersonalGhost({
          ...personalGhost,
          accuracyPct: saved.summary.accuracyPct,
          elapsedMs: saved.summary.elapsedMs,
          savedAtIso: new Date().toISOString()
        });
      }
    }
    if (authUser()) {
      const keystrokes = engine.getState().keystrokes;
      const challenge = activeChallenge();
      if (challenge) {
        setActiveChallenge(null);
        setCertBusy(true);
        void httpSync
          .verifyCertification({
            challengeId: challenge.challenge_id,
            sessionId: saved.summary.sessionId,
            profileId: `prof-${physical()}-${layoutId()}`,
            trackType: challenge.capsule.track_type || activeCapsule().trackType,
            physicalStandard: physical(),
            keystrokeBatch: keystrokes
          })
          .then((res) => {
            setCertBusy(false);
            if (res.status === 401) {
              handleSessionExpired();
            } else if (res.ok && res.badge) {
              setCertFeedback({
                kind: "success",
                message: `Insignia ${res.badge.badge_id.slice(0, 12)}… firmada con Ed25519 (${res.badge.net_wpm.toFixed(1)} WPM · ${res.badge.accuracy_pct.toFixed(1)}%). Ya puedes añadirla a LinkedIn.`,
                badge: res.badge
              });
              setSyncNotice("Certificación Ed25519 emitida (201)");
              void refreshRemoteDashboard();
              setActiveView("medallas");
            } else {
              setCertFeedback({
                kind: "error",
                message:
                  res.error ??
                  "El examen no cumplió los requisitos de precisión (≥ 95%) o cadencia IKI humana (≥ 85%)."
              });
              setActiveView("medallas");
            }
          });
      } else {
        void httpSync
          .syncSession(
            saved.summary,
            `prof-${physical()}-${layoutId()}`,
            policy(),
            keystrokes
          )
          .then((res) => {
            if (res.status === 401) {
              handleSessionExpired();
            } else if (res.ok) {
              setSyncNotice("Guardado en PostgreSQL (202)");
              void refreshRemoteDashboard();
            }
          });
      }
    }
  });
  const engine = new TypingSessionEngine(clock, storage);

  const handleAuthenticated = async (session: AuthSession) => {
    setAuthUser(session);
    setAuthModalOpen(false);
    setAuthGateReason(null);
    const localSessions = recentHistory().map((s) => s.summary);
    // ADR-0004 v1.0.2 / user-happy-path.md A4->A5: merge condicional solo si hay sesiones Guest
    if (localSessions.length > 0) {
      const res = await httpSync.mergeGuest({
        guestId: `guest-${session.uid.slice(0, 8)}`,
        profileId: `prof-${physical()}-${layoutId()}`,
        profile: {
          physical: physical(),
          layoutId: layoutId(),
          charsetMode: activeCapsule().charsetMode
        },
        sessions: localSessions
      });
      setSyncNotice(
        res.ok
          ? `Merge OK (${localSessions.length} fusionadas)`
          : "Autenticado (sync local)"
      );
    } else {
      setSyncNotice("Conectado a PostgreSQL");
    }
    await refreshRemoteDashboard();
    // user-happy-path.md A4/A5 -> D1: dirigir al Dashboard tras login/merge
    setEnteredApp(true);
    setActiveView("inicio");
  };

  const handleSignOut = () => {
    clearStoredAuthSession();
    void storage.clearLocalSessions();
    setAuthUser(null);
    setRemoteDashboard(null);
    setRecentHistory([]);
    setLastSummary(null);
    setSyncNotice(null);
    setEnteredApp(false);
  };

  const handleResetLocalCache = () => {
    void storage.clearLocalSessions().finally(() => {
      try {
        Object.keys(window.localStorage)
          .filter(
            (k) =>
              k.startsWith("app_mecanografia_ghosts_v1") ||
              k === "app_mecanografia_countdown_v1"
          )
          .forEach((k) => window.localStorage.removeItem(k));
      } catch {
        // ignore storage errors
      }
      setRecentHistory([]);
      setLastSummary(null);
      setLastGhostOutcome(null);
      setGhostVersion((v) => v + 1);
      window.location.reload();
    });
  };

  const applyTheme = (next: UiTheme) => {
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
  };

  const launchCapsule = (cap: SeedContentCapsule, keepChallenge = false) => {
    if (!keepChallenge) {
      setActiveChallenge(null);
      if (!isTrackAllowedForRole(userRole(), cap.trackType)) {
        checkFeatureGate("advanced_tracks");
        return;
      }
    }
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
    setPracticeSuggestion(null);
    resetReadyGate();
    void storage.saveKeyboardProfile(profile);
  };

  const navigateToView = (view: AppView) => {
    setOpenCustomInLibrary(false);
    const navAction = resolvePracticeNavigationAction({
      targetView: view,
      practiceStatus: status(),
      hasLastSummary: lastSummary() !== null,
      hasActiveChallenge: activeChallenge() !== null
    });
    if (navAction === "load_next_recommended") {
      const completed = new Set<string>([
        ...recentHistory().map((s) => s.summary.capsuleId),
        ...(remoteDashboard()?.completed_capsule_ids ?? [])
      ]);
      const next = resolveNextRecommendedCapsule(
        CATALOG_CAPSULES,
        completed,
        (track) => isTrackAllowedForRole(userRole(), track),
        activeCapsule()
      );
      launchCapsule(next.capsule);
      setPracticeSuggestion(
        next.reason === "next_in_program"
          ? `Siguiente sugerido del programa: ${next.capsule.title}`
          : "Ya completaste los ejercicios disponibles de tu plan. Repite esta cápsula o explora la Biblioteca."
      );
      return;
    }
    setActiveView(view);
  };

  const startCertificationChallenge = async (track: TrackType) => {
    if (!authUser()) {
      openAuthModal("Inicia sesión para presentar un Examen Oficial y emitir tu insignia Ed25519.");
      return;
    }
    setCertBusy(true);
    setCertFeedback(null);
    const res = await httpSync.createCertificationChallenge(
      track,
      `prof-${physical()}-${layoutId()}`
    );
    setCertBusy(false);
    if (res.status === 401) {
      handleSessionExpired();
      return;
    }
    if (!res.ok || !res.challenge) {
      setCertFeedback({
        kind: "error",
        message: res.error ?? "No se pudo emitir el reto de certificación."
      });
      return;
    }
    const ch = res.challenge;
    setActiveChallenge(ch);
    const certCapsule: SeedContentCapsule = {
      capsuleId: ch.capsule.capsule_id,
      title: `🏆 Examen Oficial: ${ch.capsule.title}`,
      trackType: (ch.capsule.track_type as TrackType) || track,
      language:
        ch.capsule.language === "en" || ch.capsule.language === "bilingual"
          ? ch.capsule.language
          : "es",
      charsetMode: ch.capsule.charset_mode === "ascii" ? "ascii" : "unicode",
      difficultyLevel: ch.capsule.difficulty_level || 2,
      validateNewlines: Boolean(ch.capsule.validate_newlines),
      syntaxHint: "plain",
      rawTextNfc: ch.capsule.raw_text_nfc
    };
    launchCapsule(certCapsule, true);
  };

  const selectTrack = (track: TrackType) => {
    if (!isTrackAllowedForRole(userRole(), track)) {
      checkFeatureGate("advanced_tracks");
      return;
    }
    const first = CATALOG_CAPSULES.find((c) => c.trackType === track);
    if (first) launchCapsule(first);
  };

  const startErrorDrill = (chars: readonly string[]) => {
    if (!checkFeatureGate("practice_errors")) return;
    launchCapsule(buildErrorDrillCapsule(chars, activeCapsule()));
  };

  const retryCurrentCapsule = () => {
    if (!checkFeatureGate("repeat_capsule")) return;
    launchCapsule(activeCapsule());
  };

  const nextCapsuleInCatalog = () => {
    if (!checkFeatureGate("next_capsule")) return;
    const idx = CATALOG_CAPSULES.findIndex(
      (c) => c.capsuleId === activeCapsule().capsuleId
    );
    const next = CATALOG_CAPSULES[(idx + 1) % CATALOG_CAPSULES.length] ?? CATALOG_CAPSULES[0]!;
    launchCapsule(next);
  };

  onMount(() => {
    applyTheme("dark");
    const cap = CATALOG_CAPSULES[0]!;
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
    void storage.loadRecentSessions(30).then(setRecentHistory);
    if (authUser()) {
      void refreshRemoteDashboard();
    }

    const detach = attachDomInputAdapter(window, {
      onPhysicalKeyDown: (code) => {
        if (enteredApp() && activeView() === "practica") setPressedCode(code);
      },
      onPhysicalKeyUp: () => setPressedCode(null),
      onKeyInput: (dto) => {
        if (!enteredApp() || activeView() !== "practica" || authModalOpen()) return;
        const tag = (document.activeElement as HTMLElement | null)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        if (!lastSummary()) {
          const gateDecision = resolveReadyGateKey(readyGate(), dto.key);
          if (gateDecision === "start_countdown") {
            triggerReadyGateCountdown();
            return;
          }
          if (gateDecision === "cancel_countdown") {
            resetReadyGate();
            return;
          }
          if (gateDecision === "ignore") {
            return;
          }
        }
        if (dto.key === "Escape") {
          retryCurrentCapsule();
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

    onCleanup(() => {
      clearCountdownTimer();
      detach();
    });
  });

  return (
    <>
      <AuthModal
        open={authModalOpen}
        guestSessionCount={() => recentHistory().length}
        gateReason={authGateReason}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthGateReason(null);
        }}
        onAuthenticated={(s) => void handleAuthenticated(s)}
      />

      <Show
        when={enteredApp()}
        fallback={
          <LandingView
            theme={theme}
            capsuleCount={CATALOG_CAPSULES.length}
            guestSessionCount={() => recentHistory().length}
            onThemeChange={applyTheme}
            onStartGuest={() => {
              setEnteredApp(true);
              setActiveView("inicio");
            }}
            onOpenAuth={() => openAuthModal()}
          />
        }
      >
        <div
          class={`app-layout${
            activeView() === "practica" && status() === "TYPING" ? " is-typing" : ""
          }`}
        >
          <SidebarNav
            activeView={activeView}
            onNavigate={navigateToView}
            sessionCount={() => recentHistory().length}
            authUser={authUser}
            syncNotice={syncNotice}
            onOpenAuth={() => openAuthModal()}
            onSignOut={handleSignOut}
            onResetLocalCache={handleResetLocalCache}
          />

      <main class="app-shell">
        <TopBar
          physical={physical}
          layoutId={layoutId}
          theme={theme}
          authUser={authUser}
          onPhysicalChange={(next) => {
            setPhysical(next);
            launchCapsule(activeCapsule());
          }}
          onLayoutChange={(next) => {
            setLayoutId(next);
            launchCapsule(activeCapsule());
          }}
          onThemeChange={applyTheme}
          onOpenAuth={() => openAuthModal()}
        />

        <Switch>
          <Match when={activeView() === "inicio"}>
            <HomeView
              capsules={CATALOG_CAPSULES}
              history={recentHistory}
              remoteCompletedIds={() => remoteDashboard()?.completed_capsule_ids ?? []}
              remoteTotalSessions={() => remoteDashboard()?.total_sessions ?? 0}
              remoteBestWpm={() => remoteDashboard()?.best_net_wpm ?? 0}
              userRole={userRole}
              onSelectTrack={selectTrack}
              onOpenLibraryCustom={() => {
                if (!checkFeatureGate("custom_text")) return;
                setOpenCustomInLibrary(true);
                setActiveView("biblioteca");
              }}
              onOpenStats={() => setActiveView("estadisticas")}
            />
          </Match>

          <Match when={activeView() === "biblioteca"}>
            <LibraryView
              capsules={CATALOG_CAPSULES}
              userRole={userRole}
              initialShowCustom={openCustomInLibrary()}
              onStartCapsule={launchCapsule}
              onRequireAuth={(reason) => openAuthModal(reason)}
            />
          </Match>

          <Match when={activeView() === "estadisticas"}>
            <StatsView
              history={recentHistory}
              layoutId={layoutId}
              onPracticeErrors={startErrorDrill}
            />
          </Match>

          <Match when={activeView() === "medallas"}>
            <BadgesView
              isAuthenticated={() => authUser() !== null}
              badges={() => remoteDashboard()?.badges ?? []}
              history={recentHistory}
              certBusy={certBusy}
              certFeedback={certFeedback}
              onStartChallenge={(track) => void startCertificationChallenge(track)}
              onVerifyBadgePublic={(id) => httpSync.verifyBadgePublic(id)}
              onOpenAuth={(reason) => openAuthModal(reason)}
              onGoPractice={() => navigateToView("practica")}
            />
          </Match>

          <Match when={activeView() === "equipos"}>
            <OrgAnalyticsView
              isAuthenticated={() => authUser() !== null}
              httpSync={httpSync}
              onOpenAuth={(reason) => openAuthModal(reason)}
            />
          </Match>

          <Match when={activeView() === "arcade"}>
            <ArcadeView
              userProgress={() => {
                const dash = remoteDashboard();
                const hist = recentHistory();
                const localAvgWpm =
                  hist.length > 0
                    ? hist.reduce((acc, s) => acc + s.summary.netWpm, 0) / hist.length
                    : 0;
                const completedIds = new Set([
                  ...(dash?.completed_capsule_ids ?? []),
                  ...hist.map((s) => s.summary.capsuleId)
                ]);
                const hasCodeOrAi = [...completedIds].some(
                  (id) => id.includes("code") || id.includes("cod") || id.includes("ai")
                );
                return {
                  avgNetWpm: dash && dash.total_sessions > 0 ? dash.avg_net_wpm : localAvgWpm,
                  totalSessions: Math.max(dash?.total_sessions ?? 0, hist.length),
                  hasCodeOrAiProgress: hasCodeOrAi
                };
              }}
              weakBigrams={() =>
                (remoteDashboard()?.weak_keys ?? []).map((w) => w.bigram_key)
              }
              isAuthenticated={() => authUser() !== null}
              onGameOver={(snap) => {
                if (authUser() && snap.clearedCount > 0) {
                  setSyncNotice(
                    `Arcade ${snap.mode} (${snap.tierLabel}): ${snap.score} pts (${snap.clearedCount} bloques)`
                  );
                }
              }}
              onGoPractice={() => navigateToView("practica")}
            />
          </Match>

          <Match when={activeView() === "equipos"}>
            <OrgAnalyticsView
              isAuthenticated={() => authUser() !== null}
              httpSync={httpSync}
              onOpenAuth={(reason) => openAuthModal(reason)}
            />
          </Match>

          <Match when={activeView() === "practica"}>
            <Show when={practiceSuggestion() && status() !== "TYPING" && !lastSummary()}>
              {(msg) => (
                <div class="practice-suggestion-bar" role="status">
                  <span>✨ {msg()}</span>
                  <button
                    class="btn btn-xs"
                    type="button"
                    onClick={() => {
                      setPracticeSuggestion(null);
                      setActiveView("biblioteca");
                    }}
                  >
                    Ver Biblioteca →
                  </button>
                </div>
              )}
            </Show>
            <Show when={activeChallenge()}>
              {(ch) => (
                <div class="cert-active-bar" role="status">
                  <span>
                    🛡️ <strong>Modo Certificación Oficial</strong> · Reto{" "}
                    <code>{ch().challenge_id.slice(0, 12)}…</code> · Precisión ≥ 95% · Paste bloqueado
                  </span>
                  <button
                    class="btn"
                    type="button"
                    onClick={() => {
                      setActiveChallenge(null);
                      setActiveView("medallas");
                    }}
                  >
                    Cancelar examen
                  </button>
                </div>
              )}
            </Show>
            <nav class="tracks-bar" aria-label="Tracks de práctica">
              <div class="track-chips">
                <For each={TRACK_CHIPS}>
                  {(t) => {
                    const locked = () => !isTrackAllowedForRole(userRole(), t.id);
                    return (
                      <button
                        type="button"
                        class={`chip${
                          activeCapsule().trackType === t.id ? " active" : ""
                        }${locked() ? " chip-locked" : ""}`}
                        onClick={() => selectTrack(t.id)}
                      >
                        {locked() ? `🔒 ${t.label}` : t.label}
                      </button>
                    );
                  }}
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
                    {(cap) => {
                      const recWpm = () => {
                        ghostVersion();
                        return loadSavedGhost(cap.capsuleId)?.netWpm ?? null;
                      };
                      return (
                        <option value={cap.capsuleId}>
                          {recWpm() !== null
                            ? `${cap.title} · 🏆 ${recWpm()!.toFixed(0)} WPM`
                            : cap.title}
                        </option>
                      );
                    }}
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
              onRestart={retryCurrentCapsule}
            />

            <Show
              when={!lastSummary()}
              fallback={
                <SessionSummary
                  session={lastSummary}
                  ghostOutcome={lastGhostOutcome}
                  layoutId={layoutId}
                  recentHistory={recentHistory}
                  isAuthenticated={() => authUser() !== null}
                  canNextCapsule={() =>
                    evaluateEntitlement(userRole(), "next_capsule", recentHistory().length).allowed
                  }
                  canRepeatCapsule={() =>
                    evaluateEntitlement(userRole(), "repeat_capsule", recentHistory().length).allowed
                  }
                  canPracticeErrors={() =>
                    evaluateEntitlement(userRole(), "practice_errors", recentHistory().length).allowed
                  }
                  onOpenAuth={(reason) => openAuthModal(reason ?? null)}
                  onRetry={retryCurrentCapsule}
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
                ghostTrack={activeGhostTrack}
                ghostMode={ghostMode}
                personalRecordWpm={personalRecordWpm}
                onGhostModeChange={(m) => setGhostMode(m)}
                readyGate={readyGate}
                countdownEnabled={countdownEnabled}
                lessonProgressLabel={lessonProgressLabel}
                onStartCountdown={triggerReadyGateCountdown}
                onToggleCountdown={toggleCountdownPreference}
                onOpenLibrary={() => {
                  clearCountdownTimer();
                  setActiveView("biblioteca");
                }}
              />
            </Show>

            <VisualKeyboard
              physicalStandard={physical}
              layoutId={layoutId}
              pressedCode={pressedCode}
              targetCode={nextTargetCode}
              targetChar={() =>
                status() === "COMPLETED" || status() === "SYNCING"
                  ? null
                  : (graphemes()[caretIndex()] ?? null)
              }
              heatmap={sessionHeatmap}
            />
          </Match>
        </Switch>
      </main>
    </div>
      </Show>
    </>
  );
}
