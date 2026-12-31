/**
 * @adr ADR-0004, ADR-0005
 * @contract docs/arquitectura/diagramas/user-happy-path.md
 * Momento ¡Ajá! — Resumen inmediato + teclas lentas (IKI) + historial Guest en IndexedDB.
 */

import { For, Show } from "solid-js";
import type { StoredGuestSession } from "../adapters/indexeddb-storage.js";

export interface SessionSummaryProps {
  readonly session: () => StoredGuestSession | null;
  readonly recentHistory: () => readonly StoredGuestSession[];
  readonly onRetry: () => void;
  readonly onNextCapsule: () => void;
}

export function SessionSummary(props: SessionSummaryProps) {
  return (
    <Show when={props.session()}>
      {(current) => (
        <section class="summary-card" aria-label="Resumen de sesión">
          <div style={{ display: "flex", "justify-content": "space-between", "align-items": "center" }}>
            <div>
              <h2>Sesión completada (Guardada en IndexedDB — Modo Guest)</h2>
              <p style={{ color: "var(--muted)", "font-size": "13px", "margin-top": "3px" }}>
                Tu progreso se conserva offline y se fusionará automáticamente al iniciar sesión en Sprint 3.
              </p>
            </div>
            <div class="controls-row">
              <button class="btn" type="button" onClick={props.onRetry}>
                Repetir cápsula
              </button>
              <button class="btn primary" type="button" onClick={props.onNextCapsule}>
                Siguiente cápsula →
              </button>
            </div>
          </div>

          <div class="summary-grid">
            <div class="summary-box">
              <span class="stat-label">WPM Neto</span>
              <div class="stat-value" style={{ color: "var(--accent)" }}>
                {current().summary.netWpm.toFixed(1)}
              </div>
            </div>
            <div class="summary-box">
              <span class="stat-label">WPM Bruto</span>
              <div class="stat-value">{current().summary.grossWpm.toFixed(1)}</div>
            </div>
            <div class="summary-box">
              <span class="stat-label">Precisión</span>
              <div class="stat-value" style={{ color: "var(--green)" }}>
                {current().summary.accuracyPct.toFixed(1)}%
              </div>
            </div>
            <div class="summary-box">
              <span class="stat-label">Integridad IKI</span>
              <div class="stat-value">
                {(current().summary.integrityScore * 100).toFixed(0)}%
              </div>
            </div>
          </div>

          <Show when={current().slowKeys.length > 0}>
            <div>
              <div class="stat-label" style={{ "margin-bottom": "8px" }}>
                Teclas más lentas (IKI — Candidatas a refuerzo adaptativo)
              </div>
              <div class="slow-keys">
                <For each={current().slowKeys}>
                  {(k) => (
                    <span class="slow-pill">
                      {k.code}: {k.avgIkiMs} ms
                    </span>
                  )}
                </For>
              </div>
            </div>
          </Show>

          <Show when={props.recentHistory().length > 0}>
            <div style={{ "font-size": "12px", color: "var(--muted)" }}>
              Historial local en IndexedDB: <strong>{props.recentHistory().length}</strong> sesión(es) guardada(s).
            </div>
          </Show>
        </section>
      )}
    </Show>
  );
}
