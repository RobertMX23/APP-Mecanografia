/**
 * @adr ADR-0004, ADR-0005
 * @contract docs/arquitectura/diagramas/user-happy-path.md
 * Momento ¡Ajá! — Resumen compacto integrado + etiquetas humanas del layout activo (UX-02).
 */

import { For, Show } from "solid-js";
import { formatCodeDisplayLabel } from "@app-mecanografia/keyboard-layouts";
import type { StoredGuestSession } from "../adapters/indexeddb-storage.js";

export interface SessionSummaryProps {
  readonly session: () => StoredGuestSession | null;
  readonly layoutId: () => string;
  readonly recentHistory: () => readonly StoredGuestSession[];
  readonly onRetry: () => void;
  readonly onNextCapsule: () => void;
  readonly onPracticeErrors: (chars: readonly string[]) => void;
}

export function SessionSummary(props: SessionSummaryProps) {
  return (
    <Show when={props.session()}>
      {(current) => {
        const errorList = () => current().errorChars ?? [];
        const correctedCount = () => current().summary.correctedErrors ?? 0;
        const uncorrectedCount = () => current().summary.uncorrectedErrors ?? 0;
        const cpmValue = () => current().summary.cpm ?? 0;

        return (
          <section class="summary-card" aria-label="Resumen de sesión">
            <div style={{ display: "flex", "justify-content": "space-between", "align-items": "center", gap: "12px", "flex-wrap": "wrap" }}>
              <div>
                <h2 style={{ "font-size": "17px" }}>Sesión completada (Guardada en IndexedDB — Modo Guest)</h2>
                <p style={{ color: "var(--muted)", "font-size": "12px", "margin-top": "2px" }}>
                  Revisa abajo tu <strong>Mapa de Calor IKI</strong> en el teclado visual · Historial local:{" "}
                  <strong>{props.recentHistory().length}</strong> sesión(es).
                </p>
              </div>
              <div class="controls-row">
                <Show when={errorList().length > 0}>
                  <button
                    class="btn amber"
                    type="button"
                    onClick={() => props.onPracticeErrors(errorList().map((e) => e.char))}
                  >
                    Repasar errores ({errorList().length})
                  </button>
                </Show>
                <button class="btn" type="button" onClick={props.onRetry}>
                  Repetir cápsula (Esc)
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
                <span class="stat-label">CPM (Teclas/min)</span>
                <div class="stat-value">{cpmValue().toFixed(0)}</div>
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
                <span class="stat-label">Errores (Corr / Sin corr)</span>
                <div class="stat-value" style={{ "font-size": "16px" }}>
                  <span style={{ color: "var(--amber)" }}>{correctedCount()}</span>
                  <span style={{ color: "var(--muted)" }}> / </span>
                  <span style={{ color: "var(--red)" }}>{uncorrectedCount()}</span>
                </div>
              </div>
              <div class="summary-box">
                <span class="stat-label">Integridad IKI</span>
                <div class="stat-value">
                  {(current().summary.integrityScore * 100).toFixed(0)}%
                </div>
              </div>
            </div>

            <Show when={errorList().length > 0}>
              <div>
                <div class="stat-label" style={{ "margin-bottom": "6px" }}>
                  Caracteres con error (registrados para repaso)
                </div>
                <div class="slow-keys">
                  <For each={errorList()}>
                    {(e) => (
                      <span class="error-pill">
                        {e.char === " " ? "Espacio" : e.char === "\n" ? "Enter" : e.char} × {e.count}
                      </span>
                    )}
                  </For>
                </div>
              </div>
            </Show>

            <Show when={current().slowKeys.length > 0}>
              <div>
                <div class="stat-label" style={{ "margin-bottom": "6px" }}>
                  Teclas más lentas (IKI — Candidatas a refuerzo adaptativo)
                </div>
                <div class="slow-keys">
                  <For each={current().slowKeys}>
                    {(k) => (
                      <span class="slow-pill">
                        {formatCodeDisplayLabel(k.code, props.layoutId())} · {k.avgIkiMs} ms
                      </span>
                    )}
                  </For>
                </div>
              </div>
            </Show>
          </section>
        );
      }}
    </Show>
  );
}
