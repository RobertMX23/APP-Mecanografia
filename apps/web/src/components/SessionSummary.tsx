/**
 * @adr ADR-0004, ADR-0005
 * @contract docs/arquitectura/diagramas/user-happy-path.md
 * UX-05 (estandar-ui-ux.md v1.0.2): 3 KPIs Hero, barra secundaria 1 línea, panel diagnóstico 2 columnas y lenguaje humano.
 */

import { For, Show } from "solid-js";
import { formatCodeDisplayLabel } from "@app-mecanografia/keyboard-layouts";
import type { GhostOutcomeDTO } from "@app-mecanografia/typing-engine";
import type { StoredGuestSession } from "../adapters/indexeddb-storage.js";

export interface SessionSummaryProps {
  readonly session: () => StoredGuestSession | null;
  readonly ghostOutcome?: () => GhostOutcomeDTO | null;
  readonly layoutId: () => string;
  readonly recentHistory: () => readonly StoredGuestSession[];
  readonly isAuthenticated: () => boolean;
  readonly canNextCapsule: () => boolean;
  readonly canRepeatCapsule: () => boolean;
  readonly canPracticeErrors: () => boolean;
  readonly onOpenAuth: (reason?: string) => void;
  readonly onRetry: () => void;
  readonly onNextCapsule: () => void;
  readonly onPracticeErrors: (chars: readonly string[]) => void;
}

function formatLatency(ms: number): string {
  if (ms >= 1000) return `${(ms / 1000).toFixed(1)} s`;
  return `${Math.round(ms)} ms`;
}

function formatDuration(ms: number): string {
  const safeSec = Math.max(0, ms) / 1000;
  if (safeSec < 60) return `${safeSec.toFixed(1)} s`;
  const min = Math.floor(safeSec / 60);
  const sec = Math.floor(safeSec % 60);
  return `${min}m ${String(sec).padStart(2, "0")}s`;
}

export function SessionSummary(props: SessionSummaryProps) {
  return (
    <Show when={props.session()}>
      {(current) => {
        const errorList = () => current().errorChars ?? [];
        const correctedCount = () => current().summary.correctedErrors ?? 0;
        const uncorrectedCount = () => current().summary.uncorrectedErrors ?? 0;
        const cpmValue = () => current().summary.cpm ?? 0;
        const accuracy = () => current().summary.accuracyPct;

        const tierClass = () => {
          if (accuracy() >= 95) return "tier-good";
          if (accuracy() >= 80) return "tier-mid";
          return "tier-low";
        };

        const accuracyColor = () => {
          if (accuracy() >= 95) return "var(--green)";
          if (accuracy() >= 80) return "var(--amber)";
          return "var(--red)";
        };

        const sessionCount = () => props.recentHistory().length;
        const sessionLabel = () =>
          sessionCount() === 1 ? "1 sesión guardada" : `${sessionCount()} sesiones guardadas`;

        return (
          <section class={`summary-card ${tierClass()}`} aria-label="Resumen de sesión">
            <div class="summary-header">
              <div>
                <div class="summary-title-row">
                  <h2 class="summary-title">¡Sesión completada!</h2>
                  <span class="summary-badge">
                    Guardado local · {sessionLabel()}
                  </span>
                </div>
                <p class="summary-subtitle">
                  Revisa abajo el <strong>Mapa de Calor</strong> en tu teclado para identificar teclas lentas.
                </p>
              </div>
              <div class="controls-row">
                <Show when={errorList().length > 0}>
                  <button
                    class={`btn amber${props.canPracticeErrors() ? "" : " btn-locked"}`}
                    type="button"
                    onClick={() => props.onPracticeErrors(errorList().map((e) => e.char))}
                  >
                    {props.canPracticeErrors() ? "" : "🔒 "}Repasar errores ({errorList().length})
                  </button>
                </Show>
                <button
                  class={`btn${props.canRepeatCapsule() ? "" : " btn-locked"}`}
                  type="button"
                  onClick={props.onRetry}
                >
                  {props.canRepeatCapsule() ? "Repetir cápsula (Esc)" : "🔒 Repetir cápsula"}
                </button>
                <button
                  class={`btn primary${props.canNextCapsule() ? "" : " btn-locked"}`}
                  type="button"
                  onClick={props.onNextCapsule}
                >
                  {props.canNextCapsule()
                    ? "Siguiente cápsula →"
                    : "🔒 Siguiente cápsula (Regístrate)"}
                </button>
              </div>
            </div>

            <div class="summary-hero-grid">
              <div class="summary-hero-box">
                <span class="stat-label">WPM Neto</span>
                <div class="hero-value" style={{ color: "var(--accent)" }}>
                  {current().summary.netWpm.toFixed(1)}
                </div>
                <span class="hero-hint">Palabras limpias por minuto</span>
              </div>
              <div class="summary-hero-box">
                <span class="stat-label">Precisión</span>
                <div class="hero-value" style={{ color: accuracyColor() }}>
                  {accuracy().toFixed(1)}%
                </div>
                <span class="hero-hint">Sobre pulsaciones reales</span>
              </div>
              <div class="summary-hero-box">
                <span class="stat-label">CPM</span>
                <div class="hero-value">{cpmValue().toFixed(0)}</div>
                <span class="hero-hint">Teclas por minuto</span>
              </div>
            </div>

            <Show when={props.ghostOutcome?.()}>
              {(outcome) => (
                <div class={`ghost-outcome-banner outcome-${outcome().kind}`}>
                  <span>
                    {outcome().kind === "new_record_saved" &&
                      (outcome().isFirstRecord ? (
                        <>
                          <strong>
                            🏆 ¡Primer récord Ghost guardado ({outcome().deltaWpm.toFixed(1)} WPM)!
                          </strong>{" "}
                          En tu próximo intento aparecerá tu fantasma para competir contra tu marca.
                        </>
                      ) : (
                        <>
                          <strong>🏆 ¡Nuevo récord Ghost guardado!</strong> Superaste a{" "}
                          <code>{outcome().ghostLabel}</code> por{" "}
                          <strong>+{outcome().deltaWpm.toFixed(1)} WPM</strong>.
                        </>
                      ))}
                    {outcome().kind === "guest_victory_hook" &&
                      (outcome().isFirstRecord ? (
                        <>
                          <strong>
                            🏆 ¡Primer récord Ghost guardado en local ({outcome().deltaWpm.toFixed(1)}{" "}
                            WPM)!
                          </strong>{" "}
                          Crea tu cuenta gratis para sincronizar tu Ghost en la nube.
                        </>
                      ) : (
                        <>
                          <strong>
                            🏆 ¡Venciste al Ghost por +{outcome().deltaWpm.toFixed(1)} WPM!
                          </strong>{" "}
                          Tu récord local se actualizó; crea tu cuenta gratis para sincronizarlo en
                          la nube.
                        </>
                      ))}
                    {outcome().kind === "speed_without_accuracy" &&
                      (outcome().isFirstRecord ? (
                        <>
                          <strong>
                            ⚡ Completaste el 1er intento ({outcome().deltaWpm.toFixed(1)} WPM)
                          </strong>
                          , pero necesitas <strong>≥ 90% de precisión</strong> para activar tu Ghost
                          personal.
                        </>
                      ) : (
                        <>
                          <strong>
                            ⚡ Superaste al Ghost (+{outcome().deltaWpm.toFixed(1)} WPM)
                          </strong>
                          , pero necesitas <strong>≥ 90% de precisión</strong> para guardar récord
                          Ghost.
                        </>
                      ))}
                    {outcome().kind === "ghost_won" && (
                      <>
                        <strong>👻 {outcome().ghostLabel} te ganó</strong> por{" "}
                        <strong>{Math.abs(outcome().deltaWpm).toFixed(1)} WPM</strong> — ¡inténtalo de
                        nuevo y vence tu marca!
                      </>
                    )}
                  </span>
                  <Show when={outcome().kind === "guest_victory_hook"}>
                    <button
                      type="button"
                      class="btn primary"
                      onClick={() =>
                        props.onOpenAuth(
                          `¡Venciste al Ghost por +${outcome().deltaWpm.toFixed(1)} WPM! Crea cuenta gratis para guardar tu récord Ghost.`
                        )
                      }
                    >
                      Guardar mi récord Ghost →
                    </button>
                  </Show>
                </div>
              )}
            </Show>

            <div class="summary-sub-strip">
              <div class="sub-metric">
                <span class="stat-label">WPM Bruto</span>
                <strong>{current().summary.grossWpm.toFixed(1)}</strong>
              </div>
              <div class="sub-metric">
                <span class="stat-label">Errores</span>
                <strong>
                  <span style={{ color: "var(--amber)" }}>{correctedCount()} corregidos</span>
                  <span style={{ color: "var(--muted)" }}> · </span>
                  <span style={{ color: "var(--red)" }}>{uncorrectedCount()} sin corregir</span>
                </strong>
              </div>
              <div class="sub-metric">
                <span class="stat-label">Tiempo</span>
                <strong>{formatDuration(current().summary.elapsedMs ?? 0)}</strong>
              </div>
              <div class="sub-metric">
                <span class="stat-label">Integridad IKI</span>
                <strong>{(current().summary.integrityScore * 100).toFixed(0)}%</strong>
              </div>
            </div>

            <div class="summary-diag-grid">
              <div class="diag-box">
                <div class="stat-label" style={{ "margin-bottom": "8px" }}>
                  Teclas con error (para repaso)
                </div>
                <Show
                  when={errorList().length > 0}
                  fallback={
                    <span class="diag-empty">Sin errores registrados — ¡excelente control!</span>
                  }
                >
                  <div class="slow-keys">
                    <For each={errorList()}>
                      {(e) => (
                        <span class="error-pill">
                          {e.char === " " ? "Espacio" : e.char === "\n" ? "Enter" : e.char} × {e.count}
                        </span>
                      )}
                    </For>
                  </div>
                </Show>
              </div>

              <div class="diag-box">
                <div class="stat-label" style={{ "margin-bottom": "8px" }}>
                  Teclas más lentas (Ritmo IKI)
                </div>
                <Show
                  when={current().slowKeys.length > 0}
                  fallback={<span class="diag-empty">Ritmo estable en todas las teclas.</span>}
                >
                  <div class="slow-keys">
                    <For each={current().slowKeys}>
                      {(k) => (
                        <span class="slow-pill">
                          {formatCodeDisplayLabel(k.code, props.layoutId())} · {formatLatency(k.avgIkiMs)}
                        </span>
                      )}
                    </For>
                  </div>
                </Show>
              </div>
            </div>

            <Show when={!props.isAuthenticated()}>
              <div class="guest-cta-banner">
                <span>
                  <strong>Momento de guardar tu avance:</strong> inicia sesión o crea cuenta para sincronizar tu progreso, activar Ghost y certificar tus habilidades.
                </span>
                <button class="btn primary" type="button" onClick={() => props.onOpenAuth()}>
                  Guardar progreso (Iniciar sesión) →
                </button>
              </div>
            </Show>
          </section>
        );
      }}
    </Show>
  );
}
