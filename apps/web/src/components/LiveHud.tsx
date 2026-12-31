/**
 * @adr ADR-0002
 * @contract docs/arquitectura/diagramas/dataflow-progreso-usuario.md
 */

import type { ErrorPolicy, SessionMetricsDTO, SessionStatus } from "@app-mecanografia/typing-engine";

export interface LiveHudProps {
  readonly metrics: () => SessionMetricsDTO;
  readonly status: () => SessionStatus;
  readonly policy: () => ErrorPolicy;
  readonly onPolicyChange: (policy: ErrorPolicy) => void;
  readonly onRestart: () => void;
}

export function LiveHud(props: LiveHudProps) {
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
