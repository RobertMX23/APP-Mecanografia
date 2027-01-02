/**
 * @adr ADR-0006
 * @contract docs/pm/sprint-03.5-catalogo-vistas.md (VIEW-03: Biblioteca + Custom Mode)
 */

import { For, Show, createMemo, createSignal } from "solid-js";
import {
  buildCustomCapsule,
  type SeedContentCapsule,
  type TrackType
} from "@app-mecanografia/content-packs";
import { isTrackAllowedForRole, type UserRole } from "../auth/entitlements.js";
import {
  TRACK_VISUAL_META,
  getTrackVisualMeta
} from "../utils/track-theme.js";

export interface LibraryViewProps {
  readonly capsules: readonly SeedContentCapsule[];
  readonly userRole: () => UserRole;
  readonly initialShowCustom?: boolean;
  readonly onStartCapsule: (capsule: SeedContentCapsule) => void;
  readonly onRequireAuth: (reason: string) => void;
}

const TRACK_FILTERS: ReadonlyArray<{ readonly id: "all" | TrackType; readonly label: string }> = [
  { id: "all", label: "Todos" },
  ...TRACK_VISUAL_META.map((t) => ({ id: t.id, label: t.shortLabel }))
];

export function LibraryView(props: LibraryViewProps) {
  const [query, setQuery] = createSignal("");
  const [trackFilter, setTrackFilter] = createSignal<"all" | TrackType>("all");
  const [showCustom, setShowCustom] = createSignal(Boolean(props.initialShowCustom));
  const [customTitle, setCustomTitle] = createSignal("");
  const [customText, setCustomText] = createSignal("");
  const [customError, setCustomError] = createSignal<string | null>(null);

  const filtered = createMemo(() => {
    const q = query().trim().toLowerCase();
    return props.capsules.filter((c) => {
      if (trackFilter() !== "all" && c.trackType !== trackFilter()) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.rawTextNfc.toLowerCase().includes(q) ||
        c.trackType.toLowerCase().includes(q)
      );
    });
  });

  const handleLaunchCustom = (e: Event) => {
    e.preventDefault();
    try {
      const cap = buildCustomCapsule({
        title: customTitle() || "Texto personalizado",
        rawText: customText()
      });
      setCustomError(null);
      props.onStartCapsule(cap);
    } catch (err) {
      setCustomError(err instanceof Error ? err.message : "Texto inválido");
    }
  };

  return (
    <section class="page-panel" aria-label="Biblioteca de ejercicios">
      <div class="page-header">
        <div>
          <h1 class="page-title">Biblioteca de Ejercicios</h1>
          <p class="page-subtitle">
            Catálogo plug-and-play cargado desde archivos <code>.json</code> ({props.capsules.length} ejercicios) + modo de texto personalizado.
          </p>
        </div>
        <button
          class="btn primary"
          type="button"
          onClick={() => {
            if (props.userRole() !== "registered") {
              props.onRequireAuth(
                "El modo Texto Personalizado está disponible con una cuenta gratuita. Inicia sesión para practicar tus propios textos o código."
              );
              return;
            }
            setShowCustom((v) => !v);
          }}
        >
          {props.userRole() !== "registered"
            ? "🔒 + Texto personalizado"
            : showCustom()
              ? "Cerrar editor"
              : "+ Texto personalizado"}
        </button>
      </div>

      <Show when={showCustom()}>
        <form class="custom-editor" onSubmit={handleLaunchCustom}>
          <div class="custom-editor-row">
            <input
              class="text-input"
              type="text"
              placeholder="Título del ejercicio (opcional)"
              value={customTitle()}
              onInput={(e) => setCustomTitle(e.currentTarget.value)}
            />
            <button class="btn primary" type="submit">
              Practicar este texto →
            </button>
          </div>
          <textarea
            class="text-area"
            rows={4}
            placeholder="Pega o escribe aquí el texto, poema, correo o bloque de código que quieres practicar..."
            value={customText()}
            onInput={(e) => setCustomText(e.currentTarget.value)}
          />
          <Show when={customError()}>
            <span style={{ color: "var(--red)", "font-size": "12.5px" }}>{customError()}</span>
          </Show>
        </form>
      </Show>

      <div class="library-toolbar">
        <div class="track-chips">
          <For each={TRACK_FILTERS}>
            {(f) => (
              <button
                type="button"
                class={`chip${trackFilter() === f.id ? " active" : ""}`}
                onClick={() => setTrackFilter(f.id)}
              >
                {f.label}
              </button>
            )}
          </For>
        </div>
        <input
          class="text-input search-input"
          type="search"
          placeholder="Buscar ejercicio o contenido..."
          value={query()}
          onInput={(e) => setQuery(e.currentTarget.value)}
        />
      </div>

      <div class="catalog-grid">
        <For each={filtered()}>
          {(cap) => {
            const locked = () => !isTrackAllowedForRole(props.userRole(), cap.trackType);
            const meta = getTrackVisualMeta(cap.trackType);
            return (
              <article class={`catalog-card track-${meta.accent}${locked() ? " card-locked" : ""}`}>
                <div class="track-card-top">
                  <strong>{cap.title}</strong>
                  <span class="summary-badge">
                    {locked() ? `🔒 Nivel ${cap.difficultyLevel}` : `Nivel ${cap.difficultyLevel}`}
                  </span>
                </div>
                <div class="catalog-meta">
                  <span class={`track-pill track-pill-${meta.accent}`}>
                    {meta.icon} {meta.shortLabel}
                  </span>
                  <span>
                    <code>{cap.charsetMode.toUpperCase()}</code> ·{" "}
                    <code>{cap.language.toUpperCase()}</code> · {cap.rawTextNfc.length} caracteres
                  </span>
                </div>
                <p class="catalog-preview">{cap.rawTextNfc}</p>
                <button
                  class="btn"
                  type="button"
                  onClick={() => props.onStartCapsule(cap)}
                >
                  {locked() ? "🔒 Desbloquear con cuenta gratis" : "Practicar ejercicio →"}
                </button>
              </article>
            );
          }}
        </For>
      </div>
    </section>
  );
}
