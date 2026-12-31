/**
 * @adr ADR-0002 (Canvas 2D 60 FPS Arcade Mode — WordTris / CodeTris)
 * @contract docs/pm/sprint-07.md (T-45: SRS + weak_key_profiles injection)
 */

import { For, Show, createMemo, createSignal, onCleanup, onMount } from "solid-js";
import {
  ARCADE_TIER_SPECS,
  ArcadeEngine,
  computeUserArcadeTier,
  type ArcadeMode,
  type ArcadeRuleMode,
  type ArcadeSnapshot,
  type ArcadeTier,
  type UserArcadeProgressInput
} from "../arcade/arcade-engine.js";

export interface ArcadeViewProps {
  readonly userProgress: () => UserArcadeProgressInput;
  readonly weakBigrams: () => readonly string[];
  readonly isAuthenticated: () => boolean;
  readonly onGameOver?: (snap: ArcadeSnapshot) => void;
  readonly onGoPractice: () => void;
}

const HIGH_SCORE_KEY = "app_mecanografia_arcade_highscores_v1";

function loadHighScores(): Record<ArcadeMode, number> {
  try {
    const raw = window.localStorage.getItem(HIGH_SCORE_KEY);
    if (!raw) return { wordtris: 0, codetris: 0 };
    const parsed = JSON.parse(raw) as Partial<Record<ArcadeMode, number>>;
    return {
      wordtris: Number(parsed.wordtris ?? 0) || 0,
      codetris: Number(parsed.codetris ?? 0) || 0
    };
  } catch {
    return { wordtris: 0, codetris: 0 };
  }
}

function saveHighScore(mode: ArcadeMode, score: number): Record<ArcadeMode, number> {
  const current = loadHighScores();
  if (score > current[mode]) {
    const next = { ...current, [mode]: score };
    try {
      window.localStorage.setItem(HIGH_SCORE_KEY, JSON.stringify(next));
    } catch {
      // ignore private mode
    }
    return next;
  }
  return current;
}

export function ArcadeView(props: ArcadeViewProps) {
  const [mode, setMode] = createSignal<ArcadeMode>("wordtris");
  const [ruleMode, setRuleMode] = createSignal<ArcadeRuleMode>("survival");
  const [tierSelection, setTierSelection] = createSignal<"auto" | ArcadeTier>("auto");
  const autoTier = createMemo<ArcadeTier>(() => computeUserArcadeTier(props.userProgress()));
  const activeTier = createMemo<ArcadeTier>(() => {
    const sel = tierSelection();
    return sel === "auto" ? autoTier() : sel;
  });
  const activeTierSpec = createMemo(() => ARCADE_TIER_SPECS[activeTier()]);

  const [highScores, setHighScores] = createSignal<Record<ArcadeMode, number>>(loadHighScores());
  const engine = new ArcadeEngine("wordtris", props.weakBigrams(), Math.random, activeTier());
  const [snap, setSnap] = createSignal<ArcadeSnapshot>(engine.getSnapshot());
  const [errorFlash, setErrorFlash] = createSignal(false);

  let canvasEl: HTMLCanvasElement | undefined;
  let rafId = 0;
  let lastFrameTs = 0;
  let reportedGameOver = false;

  const startGame = (
    nextMode: ArcadeMode = mode(),
    nextTier: ArcadeTier = activeTier(),
    nextRule: ArcadeRuleMode = ruleMode()
  ) => {
    setMode(nextMode);
    setRuleMode(nextRule);
    reportedGameOver = false;
    const nextSnap = engine.start(nextMode, props.weakBigrams(), nextTier, nextRule);
    setSnap(nextSnap);
  };

  const drawFrame = (s: ArcadeSnapshot) => {
    const canvas = canvasEl;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width));
    const h = Math.max(360, Math.round(rect.height));
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    ctx.save();
    ctx.scale(dpr, dpr);

    // Background
    ctx.fillStyle = "#0b1220";
    ctx.fillRect(0, 0, w, h);

    // Subtle vertical lanes grid
    ctx.strokeStyle = "rgba(148, 163, 184, 0.08)";
    ctx.lineWidth = 1;
    const cols = 8;
    for (let i = 1; i < cols; i++) {
      const x = (w / cols) * i;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }

    // Danger floor line
    const floorY = h - 22;
    ctx.strokeStyle = "rgba(239, 68, 68, 0.65)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, floorY);
    ctx.lineTo(w, floorY);
    ctx.stroke();

    // Particles
    for (const p of s.particles) {
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.xNorm * w, p.yNorm * floorY, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Falling blocks
    ctx.font = "600 16px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
    ctx.textBaseline = "middle";

    for (const b of s.blocks) {
      const textWidth = ctx.measureText(b.text).width;
      const boxW = Math.max(76, textWidth + 28);
      const boxH = 38;
      const cx = Math.min(w - boxW / 2 - 8, Math.max(boxW / 2 + 8, b.xNorm * w));
      const cy = Math.min(floorY - boxH / 2, Math.max(boxH / 2 + 6, b.yNorm * floorY));
      const rx = cx - boxW / 2;
      const ry = cy - boxH / 2;

      const isLocked = b.id === s.lockedBlockId;
      ctx.fillStyle = isLocked
        ? "rgba(56, 189, 248, 0.22)"
        : b.isSrsRetry
          ? "rgba(239, 68, 68, 0.18)"
          : b.isWeakKeyInjected
            ? "rgba(245, 158, 11, 0.18)"
            : "rgba(30, 41, 59, 0.92)";

      ctx.strokeStyle = isLocked
        ? "#38bdf8"
        : b.isSrsRetry
          ? "#f87171"
          : b.isWeakKeyInjected
            ? "#f59e0b"
            : "rgba(148, 163, 184, 0.35)";
      ctx.lineWidth = isLocked ? 2.2 : 1.4;

      ctx.beginPath();
      ctx.roundRect(rx, ry, boxW, boxH, 9);
      ctx.fill();
      ctx.stroke();

      // Tag badge (IKI / SRS)
      if (b.isSrsRetry || b.isWeakKeyInjected) {
        ctx.font = "700 9px system-ui, sans-serif";
        ctx.fillStyle = b.isSrsRetry ? "#fca5a5" : "#fcd34d";
        ctx.fillText(b.isSrsRetry ? "SRS" : "IKI", rx + 7, ry + 8);
        ctx.font = "600 16px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
      }

      // Draw typed prefix (green) + remaining (white)
      const chars = [...b.text];
      const typed = chars.slice(0, b.typedCount).join("");
      const rest = chars.slice(b.typedCount).join("");
      const startX = cx - textWidth / 2;
      const textY = cy + 2;

      if (typed) {
        ctx.fillStyle = "#22c55e";
        ctx.fillText(typed, startX, textY);
      }
      const typedW = typed ? ctx.measureText(typed).width : 0;
      ctx.fillStyle = "#f8fafc";
      ctx.fillText(rest, startX + typedW, textY);
    }

    ctx.restore();
  };

  onMount(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
      if (ev.key === "Escape") {
        ev.preventDefault();
        setSnap(engine.togglePause());
        return;
      }
      if (snap().status !== "PLAYING") return;
      if (ev.key.length !== 1) return;
      ev.preventDefault();
      const res = engine.handleChar(ev.key);
      if (!res.matched) {
        setErrorFlash(true);
        setTimeout(() => setErrorFlash(false), 120);
      }
      const next = engine.getSnapshot();
      setSnap(next);
      if (next.score > highScores()[next.mode]) {
        setHighScores(saveHighScore(next.mode, next.score));
      }
    };

    window.addEventListener("keydown", onKeyDown);

    const loop = (ts: number) => {
      if (!lastFrameTs) lastFrameTs = ts;
      const dtSec = (ts - lastFrameTs) / 1000;
      lastFrameTs = ts;

      const current = engine.step(dtSec);
      setSnap(current);
      drawFrame(current);

      if (current.status === "GAMEOVER" && !reportedGameOver) {
        reportedGameOver = true;
        setHighScores(saveHighScore(current.mode, current.score));
        props.onGameOver?.(current);
      }

      rafId = window.requestAnimationFrame(loop);
    };
    rafId = window.requestAnimationFrame(loop);

    onCleanup(() => {
      window.removeEventListener("keydown", onKeyDown);
      window.cancelAnimationFrame(rafId);
    });
  });

  const hearts = () =>
    "❤️".repeat(snap().lives) + "🖤".repeat(Math.max(0, snap().maxLives - snap().lives));

  return (
    <section class="page-panel" aria-label="Modo Arcade WordTris y CodeTris">
      <div class="page-header">
        <div>
          <h1 class="page-title">Modo Arcade: WordTris & CodeTris</h1>
          <p class="page-subtitle">
            Canvas 2D a 60 FPS con mecánica <strong>SRS</strong> e inyección adaptativa de tus{" "}
            <strong>teclas débiles IKI</strong> (<code>weak_key_profiles</code>).
          </p>
        </div>
        <div class="arcade-mode-switch">
          <select
            class="select-control"
            aria-label="Nivel adaptativo Arcade"
            value={String(tierSelection())}
            onChange={(e) => {
              const v = e.currentTarget.value;
              const nextSel = v === "auto" ? "auto" : (Number(v) as ArcadeTier);
              setTierSelection(nextSel);
              if (snap().status === "PLAYING" || snap().status === "PAUSED") {
                startGame(mode(), nextSel === "auto" ? autoTier() : nextSel);
              }
            }}
          >
            <option value="auto">
              🎯 Auto ({ARCADE_TIER_SPECS[autoTier()].label} · {Math.round(props.userProgress().avgNetWpm)} WPM)
            </option>
            <option value="1">Tier 1 · Fila Guía (ASDF·JKLÑ)</option>
            <option value="2">Tier 2 · Alcance Medio</option>
            <option value="3">Tier 3 · Fluidez Unicode (tildes/ñ)</option>
            <option value="4">Tier 4 · Developer</option>
            <option value="5">Tier 5 · Pro / AI-Era</option>
          </select>
          <select
            class="select-control"
            aria-label="Modalidad de tiempo Arcade"
            value={ruleMode()}
            onChange={(e) => {
              const nextRule = e.currentTarget.value as ArcadeRuleMode;
              setRuleMode(nextRule);
              if (snap().status === "PLAYING" || snap().status === "PAUSED") {
                startGame(mode(), activeTier(), nextRule);
              }
            }}
          >
            <option value="survival">⏱️ Supervivencia (Tiempo incremental)</option>
            <option value="timed60">⏳ Contrarreloj (60 s)</option>
          </select>
          <button
            type="button"
            class={`chip${mode() === "wordtris" ? " active" : ""}`}
            onClick={() => startGame("wordtris")}
          >
            WordTris (Palabras)
          </button>
          <button
            type="button"
            class={`chip${mode() === "codetris" ? " active" : ""}`}
            onClick={() => startGame("codetris")}
          >
            CodeTris (Código/CLI)
          </button>
          <button class="btn" type="button" onClick={props.onGoPractice}>
            Volver a Práctica →
          </button>
        </div>
      </div>

      {/* HUD Arcade */}
      <div class="arcade-hud">
        <div class="arcade-stat">
          <span class="arcade-stat-lbl">Puntaje</span>
          <strong class="arcade-stat-val">{snap().score}</strong>
        </div>
        <div class="arcade-stat">
          <span class="arcade-stat-lbl">Récord ({mode()})</span>
          <strong class="arcade-stat-val accent">🏆 {highScores()[mode()]}</strong>
        </div>
        <div class="arcade-stat">
          <span class="arcade-stat-lbl">Nivel</span>
          <strong class="arcade-stat-val">{snap().level}</strong>
        </div>
        <div class="arcade-stat">
          <span class="arcade-stat-lbl">Combo</span>
          <strong class="arcade-stat-val">×{snap().combo}</strong>
        </div>
        <div class="arcade-stat">
          <span class="arcade-stat-lbl">WPM</span>
          <strong class="arcade-stat-val accent">{snap().wpm.toFixed(0)}</strong>
        </div>
        <div class="arcade-stat">
          <span class="arcade-stat-lbl">Precisión</span>
          <strong class="arcade-stat-val">{snap().accuracyPct.toFixed(1)}%</strong>
        </div>
        <div class="arcade-stat">
          <span class="arcade-stat-lbl">
            {snap().ruleMode === "timed60" ? "Restante" : "Tiempo"}
          </span>
          <strong class="arcade-stat-val">
            {snap().ruleMode === "timed60"
              ? `${(snap().timeRemainingSec ?? 60).toFixed(1)} s`
              : `${snap().elapsedSec.toFixed(1)} s`}
          </strong>
        </div>
        <div class="arcade-stat">
          <span class="arcade-stat-lbl">Vidas</span>
          <strong class="arcade-stat-val">{hearts()}</strong>
        </div>
        <div class="arcade-hud-actions">
          <Show
            when={snap().status === "PLAYING" || snap().status === "PAUSED"}
            fallback={
              <button class="btn primary" type="button" onClick={() => startGame(mode())}>
                {snap().status === "GAMEOVER" ? "Jugar de nuevo" : "Iniciar Arcade ▶"}
              </button>
            }
          >
            <button class="btn" type="button" onClick={() => setSnap(engine.togglePause())}>
              {snap().status === "PAUSED" ? "Reanudar ▶" : "Pausar (Esc)"}
            </button>
            <button class="btn" type="button" onClick={() => startGame(mode())}>
              Reiniciar
            </button>
          </Show>
        </div>
      </div>

      {/* Weak Keys IKI Chips + Active Tier */}
      <div class="arcade-weak-bar">
        <span class="mode-tag cyan">
          {activeTierSpec().label} ({tierSelection() === "auto" ? "Auto" : "Manual"})
        </span>
        <span class="arcade-weak-title">
          {activeTierSpec().description} ·{" "}
          {props.weakBigrams().length > 0
            ? "Bigramas IKI activos:"
            : "Completa sesiones para perfilar bigramas IKI"}
        </span>
        <Show when={props.weakBigrams().length > 0}>
          <For each={props.weakBigrams().slice(0, 6)}>
            {(bg) => <span class="mode-tag amber">{bg}</span>}
          </For>
        </Show>
      </div>

      {/* Canvas 2D Arena */}
      <div class={`arcade-stage${errorFlash() ? " arcade-stage-err" : ""}`}>
        <canvas ref={canvasEl} class="arcade-canvas" />

        <Show when={snap().status === "READY"}>
          <div class="arcade-overlay">
            <h2>{mode() === "wordtris" ? "WordTris" : "CodeTris"}</h2>
            <p class="page-subtitle">
              Teclea los bloques antes de que toquen la línea roja. Los bloques{" "}
              <strong style={{ color: "#fcd34d" }}>IKI</strong> entrenan tus teclas lentas y los{" "}
              <strong style={{ color: "#fca5a5" }}>SRS</strong> refuerzan palabras falladas.
            </p>
            <button class="btn primary btn-lg" type="button" onClick={() => startGame(mode())}>
              Comenzar partida ▶
            </button>
          </div>
        </Show>

        <Show when={snap().status === "PAUSED"}>
          <div class="arcade-overlay">
            <h2>En Pausa</h2>
            <button class="btn primary" type="button" onClick={() => setSnap(engine.togglePause())}>
              Reanudar ▶
            </button>
          </div>
        </Show>

        <Show when={snap().status === "GAMEOVER"}>
          <div class="arcade-overlay">
            <h2>Fin de la partida</h2>
            <p class="page-subtitle">
              Puntaje: <strong>{snap().score}</strong> · Velocidad:{" "}
              <strong>{snap().wpm.toFixed(1)} WPM</strong> · Tiempo:{" "}
              <strong>{snap().elapsedSec.toFixed(1)} s</strong> · Bloques:{" "}
              <strong>{snap().clearedCount}</strong> · Racha máx.:{" "}
              <strong>×{snap().maxCombo}</strong> · Precisión:{" "}
              <strong>{snap().accuracyPct.toFixed(1)}%</strong>
              {props.isAuthenticated() ? " · Resumen sincronizado" : ""}
            </p>
            <button class="btn primary btn-lg" type="button" onClick={() => startGame(mode())}>
              Intentar de nuevo ▶
            </button>
          </div>
        </Show>
      </div>
    </section>
  );
}
