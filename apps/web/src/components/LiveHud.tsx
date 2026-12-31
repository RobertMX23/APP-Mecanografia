/**
 * @adr ADR-0002
 * @contract docs/arquitectura/diagramas/dataflow-progreso-usuario.md
 */

import { createEffect, createSignal, onCleanup } from "solid-js";
import type { ErrorPolicy, SessionMetricsDTO, SessionStatus } from "@app-mecanografia/typing-engine";

function formatElapsed(ms: number): string {
  const safeMs = Math.max(0, ms);
  const totalSec = safeMs / 1000;
  if (totalSec < 60) return `${totalSec.toFixed(1)} s`;
  const min = Math.floor(totalSec / 60);
  const sec = Math.floor(totalSec % 60);
  return `${min}m ${String(sec).padStart(2, "0")}s`;
}

export interface LiveHudProps {
  readonly metrics: () => SessionMetricsDTO;
  readonly status: () => SessionStatus;
  readonly policy: () => ErrorPolicy;
  readonly onPolicyChange: (policy: ErrorPolicy) => void;
  readonly onRestart: () => void;
}

export function LiveHud(props: LiveHudProps) {
  const [elapsedMs, setElapsedMs] = createSignal<number>(0);

  createEffect(() => {
    const st = props.status();
    if (st === "READY" || st === "IDLE" || st === "LOADING") {
      setElapsedMs(0);
      return;
    }
    if (st !== "TYPING") return;
    const startedAt = performance.now() - elapsedMs();
    const timer = window.setInterval(() => {
      setElapsedMs(performance.now() - startedAt);
    }, 100);
    onCleanup(() => window.clearInterval(timer));
  });

  return (
    <section class="hud-card" aria-label="Métricas en vivo">
      <div class="hud-stats">
        <div class="stat-group">
          <div class="stat">
            <span class="stat-label">WPM Neto</span>
            <span class="stat-value" style={{ color: "var(--accent)" }}>
              {props.metrics().netWpm.toFixed(0)}
            </span>
          </div>
          <div class="stat">
            <span class="stat-label">CPM</span>
            <span class="stat-value">{props.metrics().cpm.toFixed(0)}</span>
          </div>
          <div class="stat">
            <span class="stat-label">Precisión</span>
            <span class="stat-value" style={{ color: "var(--green)" }}>
              {props.metrics().accuracyPct.toFixed(1)}%
            </span>
          </div>
          <div class="stat">
            <span class="stat-label">Avance</span>
            <span class="stat-value">{props.metrics().avancePct.toFixed(0)}%</span>
          </div>
          <div class="stat">
            <span class="stat-label">Racha</span>
            <span class="stat-value">{props.metrics().currentStreak}</span>
          </div>
          <div class="stat">
            <span class="stat-label">IKI Promedio</span>
            <span class="stat-value">{props.metrics().avgIkiMs.toFixed(0)} ms</span>
          </div>
          <div class="stat">
            <span class="stat-label">Tiempo</span>
            <span class="stat-value">{formatElapsed(elapsedMs())}</span>
          </div>
        </div>

        <div class="controls-row">
          <select
            aria-label="Política de error"
            value={props.policy()}
            onChange={(e) => props.onPolicyChange(e.currentTarget.value as ErrorPolicy)}
          >
            <option value="flow">Modo Flow</option>
            <option value="strict">Modo Strict</option>
            <option value="diacritic-tolerant">Tolerante a tildes</option>
          </select>
          <button class="btn" type="button" onClick={props.onRestart}>
            Reiniciar (Tab/Esc)
          </button>
        </div>
      </div>

      <div class="progress-track">
        <div class="progress-fill" style={{ width: `${props.metrics().avancePct}%` }} />
      </div>
    </section>
  );
}
