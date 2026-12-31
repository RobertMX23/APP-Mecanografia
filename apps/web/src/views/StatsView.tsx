/**
 * @adr ADR-0004
 * @contract docs/pm/sprint-03.5-catalogo-vistas.md (VIEW-04: Estadísticas / Dashboard)
 */

import { For, Show, createMemo } from "solid-js";
import { formatCodeDisplayLabel } from "@app-mecanografia/keyboard-layouts";
import type { StoredGuestSession } from "../adapters/indexeddb-storage.js";

export interface StatsViewProps {
  readonly history: () => readonly StoredGuestSession[];
  readonly layoutId: () => string;
  readonly onPracticeErrors: (chars: readonly string[]) => void;
}

function formatDuration(ms: number): string {
  const totalSec = Math.round(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  if (min === 0) return `${sec} s`;
  return `${min} min ${sec} s`;
}

export function StatsView(props: StatsViewProps) {
  const totals = createMemo(() => {
    const list = props.history();
    if (list.length === 0) {
      return {
        sessions: 0,
        totalMs: 0,
        avgWpm: 0,
        avgCpm: 0,
        avgAcc: 100,
        bestWpm: 0
      };
    }
    let totalMs = 0;
    let sumWpm = 0;
    let sumCpm = 0;
    let sumAcc = 0;
    let bestWpm = 0;
    for (const item of list) {
      totalMs += item.summary.elapsedMs ?? 0;
      sumWpm += item.summary.netWpm;
      sumCpm += item.summary.cpm ?? Math.round(item.summary.grossWpm * 5);
      sumAcc += item.summary.accuracyPct;
      if (item.summary.netWpm > bestWpm) bestWpm = item.summary.netWpm;
    }
    return {
      sessions: list.length,
      totalMs,
      avgWpm: sumWpm / list.length,
      avgCpm: sumCpm / list.length,
      avgAcc: sumAcc / list.length,
      bestWpm
    };
  });

  const aggregatedErrors = createMemo(() => {
    const map = new Map<string, number>();
    for (const item of props.history()) {
      for (const e of item.errorChars ?? []) {
        map.set(e.char, (map.get(e.char) ?? 0) + e.count);
      }
    }
    return [...map.entries()]
      .map(([char, count]) => ({ char, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  });

  const aggregatedSlow = createMemo(() => {
    const map = new Map<string, { sum: number; n: number }>();
    for (const item of props.history()) {
      for (const k of item.slowKeys) {
        const prev = map.get(k.code) ?? { sum: 0, n: 0 };
        map.set(k.code, { sum: prev.sum + k.avgIkiMs, n: prev.n + 1 });
      }
    }
    return [...map.entries()]
      .map(([code, st]) => ({ code, avgMs: Math.round(st.sum / st.n) }))
      .sort((a, b) => b.avgMs - a.avgMs)
      .slice(0, 6);
  });

  const recentChart = createMemo(() => [...props.history()].slice(0, 8).reverse());
  const maxChartWpm = createMemo(() =>
    Math.max(20, ...recentChart().map((s) => s.summary.netWpm))
  );

  return (
    <section class="page-panel" aria-label="Estadísticas y Dashboard">
      <div class="page-header">
        <div>
          <h1 class="page-title">Estadísticas de Progreso</h1>
          <p class="page-subtitle">
            Métricas consolidadas de tus sesiones guardadas localmente (listas para sincronizar con <code>GET /v1/users/me/dashboard</code>).
          </p>
        </div>
        <Show when={aggregatedErrors().length > 0}>
          <button
            class="btn amber"
            type="button"
            onClick={() => props.onPracticeErrors(aggregatedErrors().map((e) => e.char))}
          >
            Repasar teclas débiles ({aggregatedErrors().length})
          </button>
        </Show>
      </div>

      <div class="summary-hero-grid">
        <div class="summary-hero-box">
          <span class="stat-label">Velocidad Promedio</span>
          <div class="hero-value" style={{ color: "var(--accent)" }}>
            {totals().avgWpm.toFixed(1)} WPM
          </div>
          <span class="hero-hint">
            Mejor marca: {totals().bestWpm.toFixed(1)} WPM · {totals().avgCpm.toFixed(0)} CPM
          </span>
        </div>
        <div class="summary-hero-box">
          <span class="stat-label">Precisión Media</span>
          <div class="hero-value" style={{ color: "var(--green)" }}>
            {totals().avgAcc.toFixed(1)}%
          </div>
          <span class="hero-hint">Sobre {totals().sessions} sesiones registradas</span>
        </div>
        <div class="summary-hero-box">
          <span class="stat-label">Tiempo Activo</span>
          <div class="hero-value">{formatDuration(totals().totalMs)}</div>
          <span class="hero-hint">Objetivo diario sugerido: 15 minutos</span>
        </div>
      </div>

      <Show
        when={recentChart().length > 0}
        fallback={
          <div class="diag-box">
            <p class="page-subtitle">
              Aún no hay sesiones registradas. Completa tu primera cápsula en <strong>Práctica</strong> para ver tu evolución.
            </p>
          </div>
        }
      >
        <div class="diag-box">
          <div class="stat-label" style={{ "margin-bottom": "12px" }}>
            Evolución reciente de velocidad (WPM Neto)
          </div>
          <div class="wpm-bars">
            <For each={recentChart()}>
              {(item, idx) => {
                const heightPct = () =>
                  Math.max(12, Math.round((item.summary.netWpm / maxChartWpm()) * 100));
                return (
                  <div class="wpm-bar-col">
                    <span class="wpm-bar-val">{item.summary.netWpm.toFixed(0)}</span>
                    <div class="wpm-bar-track">
                      <div class="wpm-bar-fill" style={{ height: `${heightPct()}%` }} />
                    </div>
                    <span class="wpm-bar-label">#{idx() + 1}</span>
                  </div>
                );
              }}
            </For>
          </div>
        </div>
      </Show>

      <div class="summary-diag-grid">
        <div class="diag-box">
          <div class="stat-label" style={{ "margin-bottom": "10px" }}>
            Teclas con más errores acumulados
          </div>
          <Show
            when={aggregatedErrors().length > 0}
            fallback={<span class="diag-empty">Sin errores acumulados todavía.</span>}
          >
            <div class="slow-keys">
              <For each={aggregatedErrors()}>
                {(e) => (
                  <span class="error-pill">
                    {e.char === " " ? "Espacio" : e.char} × {e.count}
                  </span>
                )}
              </For>
            </div>
          </Show>
        </div>

        <div class="diag-box">
          <div class="stat-label" style={{ "margin-bottom": "10px" }}>
            Teclas más lentas acumuladas (IKI)
          </div>
          <Show
            when={aggregatedSlow().length > 0}
            fallback={<span class="diag-empty">Completa sesiones para calcular tu perfil IKI.</span>}
          >
            <div class="slow-keys">
              <For each={aggregatedSlow()}>
                {(k) => (
                  <span class="slow-pill">
                    {formatCodeDisplayLabel(k.code, props.layoutId())} · {k.avgMs} ms
                  </span>
                )}
              </For>
            </div>
          </Show>
        </div>
      </div>
    </section>
  );
}
