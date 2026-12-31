/**
 * @adr ADR-0002
 * @contract docs/pm/sprint-03.5-catalogo-vistas.md (VIEW-01: Inicio / Hub de Modos y Tracks)
 */

import { For, createMemo } from "solid-js";
import type { SeedContentCapsule, TrackType } from "@app-mecanografia/content-packs";
import { isTrackAllowedForRole, type UserRole } from "../auth/entitlements.js";
import type { StoredGuestSession } from "../adapters/indexeddb-storage.js";

export interface HomeViewProps {
  readonly capsules: readonly SeedContentCapsule[];
  readonly history: () => readonly StoredGuestSession[];
  readonly remoteCompletedIds?: () => readonly string[];
  readonly remoteTotalSessions?: () => number;
  readonly remoteBestWpm?: () => number;
  readonly userRole: () => UserRole;
  readonly onSelectTrack: (track: TrackType) => void;
  readonly onOpenLibraryCustom: () => void;
  readonly onOpenStats: () => void;
}

const TRACK_META: ReadonlyArray<{
  readonly id: TrackType;
  readonly icon: string;
  readonly accent: "blue" | "green" | "purple" | "amber" | "cyan" | "red";
  readonly title: string;
  readonly desc: string;
  readonly badge: string;
}> = [
  {
    id: "fundamentos",
    icon: "⌨",
    accent: "blue",
    title: "Fundamentos",
    desc: "Fila guía (ASDF · JKLÑ) y alcance progresivo de dedos.",
    badge: "Inicial"
  },
  {
    id: "positivo",
    icon: "✦",
    accent: "green",
    title: "Aprendizaje Positivo",
    desc: "Frases de ritmo, enfoque y precisión sostenida.",
    badge: "Fluidez"
  },
  {
    id: "poesia",
    icon: "¶",
    accent: "purple",
    title: "Poesía y Saltos",
    desc: "Tildes en español (Unicode NFC) y control de Enter.",
    badge: "Unicode"
  },
  {
    id: "correo",
    icon: "✉",
    accent: "amber",
    title: "Correos Ejecutivos",
    desc: "Redacción profesional, puntuación y formato limpio.",
    badge: "Oficina"
  },
  {
    id: "codigo",
    icon: "</>",
    accent: "cyan",
    title: "Código (C / C++ / Lisp)",
    desc: "Punteros, templates, paréntesis y delimitadores ASCII.",
    badge: "Developer"
  },
  {
    id: "ai_agents",
    icon: "{ }",
    accent: "red",
    title: "AI Agents (JSON / CLI)",
    desc: "Payloads JSON, comandos Git/GCP y prompts estructurados.",
    badge: "AI-Era"
  }
];

export function HomeView(props: HomeViewProps) {
  const completedIds = createMemo(() => {
    const set = new Set<string>();
    for (const s of props.history()) {
      set.add(s.summary.capsuleId);
    }
    for (const id of props.remoteCompletedIds?.() ?? []) {
      set.add(id);
    }
    return set;
  });

  const totalSessions = createMemo(() =>
    Math.max(props.history().length, props.remoteTotalSessions?.() ?? 0)
  );

  const bestWpm = createMemo(() => {
    let best = props.remoteBestWpm?.() ?? 0;
    for (const s of props.history()) {
      if (s.summary.netWpm > best) best = s.summary.netWpm;
    }
    return best;
  });

  return (
    <section class="page-panel" aria-label="Inicio — Hub de Modos y Tracks">
      <div class="page-header">
        <div>
          <h1 class="page-title">Centro de Entrenamiento</h1>
          <p class="page-subtitle">
            Elige un modo rápido o continúa un track progresivo. Todo tu progreso se guarda localmente.
          </p>
        </div>
        <button class="btn primary" type="button" onClick={() => props.onSelectTrack("fundamentos")}>
          Practicar ahora →
        </button>
      </div>

      <div>
        <div class="section-bar">
          <h2 class="section-heading">Modos Rápidos</h2>
          <span class="section-hint">Acceso directo en 1 clic</span>
        </div>
        <div class="mode-cards-grid">
          <button class="mode-card accent-blue" type="button" onClick={() => props.onSelectTrack("fundamentos")}>
            <div class="mode-card-head">
              <span class="mode-icon">⌨</span>
              <span class="mode-tag">Modo Guiado</span>
            </div>
            <strong>Práctica Progresiva</strong>
            <span>Empieza en fila guía con teclado visual ANSI/ISO/JIS y guía por dedo.</span>
          </button>
          <button class="mode-card accent-amber" type="button" onClick={props.onOpenLibraryCustom}>
            <div class="mode-card-head">
              <span class="mode-icon">✎</span>
              <span class="mode-tag amber">
                {props.userRole() === "registered" ? "Personalizado" : "🔒 Cuenta gratis"}
              </span>
            </div>
            <strong>Texto Personalizado</strong>
            <span>Pega o escribe cualquier texto, código o nota y practícalo al instante.</span>
          </button>
          <button class="mode-card accent-cyan" type="button" onClick={() => props.onSelectTrack("codigo")}>
            <div class="mode-card-head">
              <span class="mode-icon">&lt;/&gt;</span>
              <span class="mode-tag cyan">
                {props.userRole() === "registered" ? "Developer" : "🔒 Cuenta gratis"}
              </span>
            </div>
            <strong>Código y AI-Era</strong>
            <span>Entrena símbolos reales de C, C++20, Lisp, JSON y CLI en ASCII estricto.</span>
          </button>
          <button class="mode-card accent-green" type="button" onClick={props.onOpenStats}>
            <div class="mode-card-head">
              <span class="mode-icon">▤</span>
              <span class="mode-tag green">Tu Avance</span>
            </div>
            <strong>
              {totalSessions()} {totalSessions() === 1 ? "sesión" : "sesiones"} · Mejor {bestWpm().toFixed(0)} WPM
            </strong>
            <span>Consulta tu tiempo practicado, precisión histórica y teclas débiles.</span>
          </button>
        </div>
      </div>

      <div>
        <div class="section-bar">
          <h2 class="section-heading">Tracks del Catálogo</h2>
          <span class="section-hint">{props.capsules.length} ejercicios disponibles</span>
        </div>
        <div class="tracks-grid">
          <For each={TRACK_META}>
            {(t) => {
              const items = () => props.capsules.filter((c) => c.trackType === t.id);
              const done = () => items().filter((c) => completedIds().has(c.capsuleId)).length;
              const pct = () => (items().length > 0 ? Math.round((done() / items().length) * 100) : 0);
              const locked = () => !isTrackAllowedForRole(props.userRole(), t.id);

              return (
                <button
                  class={`track-card track-${t.accent}${locked() ? " card-locked" : ""}`}
                  type="button"
                  onClick={() => props.onSelectTrack(t.id)}
                >
                  <div class="track-card-top">
                    <div class="track-title-wrap">
                      <span class={`track-icon track-icon-${t.accent}`}>{t.icon}</span>
                      <strong>{t.title}</strong>
                    </div>
                    <span class={`track-pill track-pill-${t.accent}`}>
                      {locked() ? `🔒 ${t.badge}` : t.badge}
                    </span>
                  </div>
                  <p class="track-card-desc">{t.desc}</p>
                  <div class="track-card-foot">
                    <span>
                      {done()} / {items().length} completados
                    </span>
                    <strong>{pct()}%</strong>
                  </div>
                  <div class="progress-track">
                    <div class="progress-fill" style={{ width: `${pct()}%` }} />
                  </div>
                </button>
              );
            }}
          </For>
        </div>
      </div>
    </section>
  );
}
