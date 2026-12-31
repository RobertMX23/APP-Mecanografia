/**
 * @adr ADR-0002
 * @contract docs/pm/sprint-03.5-catalogo-vistas.md
 * Navegación lateral estilo EdClub (6 vistas de producto).
 */

import { For } from "solid-js";

export type AppView =
  | "inicio"
  | "practica"
  | "biblioteca"
  | "estadisticas"
  | "medallas"
  | "arcade";

export interface SidebarNavProps {
  readonly activeView: () => AppView;
  readonly onNavigate: (view: AppView) => void;
  readonly sessionCount: () => number;
}

const NAV_ITEMS: ReadonlyArray<{
  readonly id: AppView;
  readonly label: string;
  readonly icon: string;
}> = [
  { id: "inicio", label: "Inicio", icon: "⌂" },
  { id: "practica", label: "Práctica", icon: "⌨" },
  { id: "biblioteca", label: "Biblioteca", icon: "▤" },
  { id: "estadisticas", label: "Estadísticas", icon: "▥" },
  { id: "medallas", label: "Medallas", icon: "✦" },
  { id: "arcade", label: "Competencia", icon: "⚡" }
];

export function SidebarNav(props: SidebarNavProps) {
  return (
    <aside class="sidebar-nav" aria-label="Navegación principal">
      <div class="sidebar-brand">
        <span class="sidebar-logo">AM</span>
        <div>
          <div class="sidebar-title">Mecanografía</div>
          <div class="sidebar-sub">Local-First</div>
        </div>
      </div>

      <nav class="sidebar-links">
        <For each={NAV_ITEMS}>
          {(item) => (
            <button
              type="button"
              class={`nav-item${props.activeView() === item.id ? " active" : ""}`}
              onClick={() => props.onNavigate(item.id)}
            >
              <span class="nav-icon" aria-hidden="true">
                {item.icon}
              </span>
              <span>{item.label}</span>
            </button>
          )}
        </For>
      </nav>

      <div class="sidebar-footer">
        <span class="pill-guest">Guest Offline-First</span>
        <span class="sidebar-meta">
          {props.sessionCount()}{" "}
          {props.sessionCount() === 1 ? "sesión local" : "sesiones locales"}
        </span>
      </div>
    </aside>
  );
}
