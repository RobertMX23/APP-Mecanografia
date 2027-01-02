/**
 * @adr ADR-0002
 * @contract docs/arquitectura/estandar-ui-ux.md (Design System — Mapa Semántico Único de los 7 Tracks)
 * Fuente única de verdad (Single Source of Truth) para tokens de color, íconos y etiquetas de tracks
 * compartida por Inicio (HomeView), Biblioteca (LibraryView), Práctica, Estadísticas y Medallas.
 */

import type { TrackType } from "@app-mecanografia/content-packs";

export type TrackAccent = "blue" | "green" | "purple" | "amber" | "cyan" | "red" | "teal";

export interface TrackVisualMeta {
  readonly id: TrackType;
  readonly icon: string;
  readonly accent: TrackAccent;
  readonly shortLabel: string;
  readonly title: string;
  readonly desc: string;
  readonly badge: string;
}

export const TRACK_VISUAL_META: readonly TrackVisualMeta[] = [
  {
    id: "fundamentos",
    icon: "⌨",
    accent: "blue",
    shortLabel: "Fundamentos",
    title: "Fundamentos",
    desc: "Fila guía (ASDF · JKLÑ) y alcance progresivo de dedos.",
    badge: "Inicial"
  },
  {
    id: "positivo",
    icon: "✦",
    accent: "green",
    shortLabel: "Positivo",
    title: "Aprendizaje Positivo",
    desc: "Frases de ritmo, enfoque y precisión sostenida.",
    badge: "Fluidez"
  },
  {
    id: "poesia",
    icon: "¶",
    accent: "purple",
    shortLabel: "Poesía",
    title: "Poesía y Saltos",
    desc: "Tildes en español (Unicode NFC) y control de Enter.",
    badge: "Unicode"
  },
  {
    id: "correo",
    icon: "✉",
    accent: "amber",
    shortLabel: "Correos",
    title: "Correos Ejecutivos",
    desc: "Redacción profesional, puntuación y formato limpio.",
    badge: "Oficina"
  },
  {
    id: "codigo",
    icon: "</>",
    accent: "cyan",
    shortLabel: "Código",
    title: "Código (C / C++ / Lisp)",
    desc: "Punteros, templates, paréntesis y delimitadores ASCII.",
    badge: "Developer"
  },
  {
    id: "ai_agents",
    icon: "{ }",
    accent: "red",
    shortLabel: "AI Agents",
    title: "AI Agents (JSON / CLI)",
    desc: "Payloads JSON, comandos Git/GCP y prompts estructurados.",
    badge: "AI-Era"
  },
  {
    id: "noticias",
    icon: "🌐",
    accent: "teal",
    shortLabel: "Bilingüe",
    title: "Bilingüe (ES ↔ EN)",
    desc: "Cápsulas paralelas español-inglés con pista de traducción en vivo.",
    badge: "Idiomas"
  }
];

const TRACK_MAP = new Map<TrackType, TrackVisualMeta>(
  TRACK_VISUAL_META.map((item) => [item.id, item])
);

export function getTrackVisualMeta(track: TrackType): TrackVisualMeta {
  return TRACK_MAP.get(track) ?? TRACK_VISUAL_META[0]!;
}
