/**
 * @adr ADR-0002
 * @contract docs/pm/sprint-03.5-catalogo-vistas.md (VIEW-01: Inicio / Hub de Modos y Tracks)
 */

import { For, createMemo } from "solid-js";
import type { SeedContentCapsule, TrackType } from "@app-mecanografia/content-packs";
import type { StoredGuestSession } from "../adapters/indexeddb-storage.js";

export interface HomeViewProps {
  readonly capsules: readonly SeedContentCapsule[];
  readonly history: () => readonly StoredGuestSession[];
  readonly onSelectTrack: (track: TrackType) => void;
  readonly onOpenLibraryCustom: () => void;
  readonly onOpenStats: () => void;
}

const TRACK_META: ReadonlyArray<{
  readonly id: TrackType;
  readonly title: string;
  readonly desc: string;
  readonly badge: string;
}> = [
  {
    id: "fundamentos",
    title: "Fundamentos",
    desc: "Fila guía (ASDF · JKLÑ) y alcance progresivo de dedos.",
    badge: "Inicial"
  },
  {
    id: "positivo",
    title: "Aprendizaje Positivo",
    desc: "Frases de ritmo, enfoque y precisión sostenida.",
    badge: "Fluidez"
  },
  {
    id: "poesia",
    title: "Poesía y Saltos",
    desc: "Tildes en español (Unicode NFC) y control de Enter.",
    badge: "Unicode"
  },
  {
    id: "correo",
    title: "Correos Ejecutivos",
    desc: "Redacción profesional, puntuación y formato limpio.",
    badge: "Oficina"
  },
  {
    id: "codigo",
    title: "Código (C / C++ / Lisp)",
    desc: "Punteros, templates, paréntesis y delimitadores ASCII.",
    badge: "Developer"
  },
  {
    id: "ai_agents",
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
    return set;
  });

  const bestWpm = createMemo(() => {
    let best = 0;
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

      <div class="mode-cards-grid">
        <button class="mode-card" type="button" onClick={() => props.onSelectTrack("fundamentos")}>
          <span class="mode-tag">Modo Guiado</span>
          <strong>Práctica Progresiva</strong>
          <span>Empieza en fila guía con teclado visual ANSI/ISO/JIS y guía por dedo.</span>
        </button>
        <button class="mode-card" type="button" onClick={props.onOpenLibraryCustom}>
          <span class="mode-tag amber">Personalizado</span>
          <strong>Texto Personalizado</strong>
          <span>Pega o escribe cualquier texto, código o nota y practícalo al instante.</span>
        </button>
        <button class="mode-card" type="button" onClick={() => props.onSelectTrack("codigo")}>
          <span class="mode-tag cyan">Developer</span>
          <strong>Código y AI-Era</strong>
          <span>Entrena símbolos reales de C, C++20, Lisp, JSON y CLI en ASCII estricto.</span>
        </button>
        <button class="mode-card" type="button" onClick={props.onOpenStats}>
          <span class="mode-tag green">Tu Avance</span>
          <strong>
            {props.history().length} {props.history().length === 1 ? "sesión" : "sesiones"} · Mejor {bestWpm().toFixed(0)} WPM
          </strong>
          <span>Consulta tu tiempo practicado, precisión histórica y teclas débiles.</span>
        </button>
      </div>

      <div>
        <h2 class="section-heading">Tracks del Catálogo ({props.capsules.length} ejercicios disponibles)</h2>
        <div class="tracks-grid">
          <For each={TRACK_META}>
            {(t) => {
              const items = () => props.capsules.filter((c) => c.trackType === t.id);
              const done = () => items().filter((c) => completedIds().has(c.capsuleId)).length;
              const pct = () => (items().length > 0 ? Math.round((done() / items().length) * 100) : 0);

              return (
                <button class="track-card" type="button" onClick={() => props.onSelectTrack(t.id)}>
                  <div class="track-card-top">
                    <strong>{t.title}</strong>
                    <span class="summary-badge">{t.badge}</span>
                  </div>
                  <p class="track-card-desc">{t.desc}</p>
                  <div class="track-card-foot">
                    <span>
                      {done()} / {items().length} completados
                    </span>
                    <span>{pct()}%</span>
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
