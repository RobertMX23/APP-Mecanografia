/**
 * @adr ADR-0002
 * @contract docs/pm/sprint-03.5-catalogo-vistas.md
 * Navegación lateral estilo EdClub (6 vistas de producto).
 */

import { For, Show } from "solid-js";
import type { AuthSession } from "../adapters/firebase-auth.js";

export type AppView =
  | "inicio"
  | "practica"
  | "biblioteca"
  | "estadisticas"
  | "medallas"
  | "arcade"
  | "equipos";

export interface SidebarNavProps {
  readonly activeView: () => AppView;
  readonly onNavigate: (view: AppView) => void;
  readonly sessionCount: () => number;
  readonly authUser: () => AuthSession | null;
  readonly syncNotice: () => string | null;
  readonly onOpenAuth: () => void;
  readonly onSignOut: () => void;
  readonly onResetLocalCache?: () => void;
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
  { id: "arcade", label: "Competencia", icon: "⚡" },
  { id: "equipos", label: "Equipos B2B", icon: "◎" }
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
        <Show
          when={props.authUser()}
          fallback={
            <>
              <span class="pill-guest">Guest Offline-First</span>
              <span class="sidebar-meta">
                {props.sessionCount()}{" "}
                {props.sessionCount() === 1 ? "sesión local" : "sesiones locales"}
              </span>
              <button class="btn" type="button" onClick={props.onOpenAuth}>
                Iniciar sesión
              </button>
            </>
          }
        >
          {(user) => (
            <>
              <span class="pill-auth">Autenticado · API Sync</span>
              <div class="sidebar-user-name" title={user().email}>
                {user().displayName}
              </div>
              <Show when={props.syncNotice()}>
                <span class="sidebar-sync-ok">{props.syncNotice()}</span>
              </Show>
              <button class="btn" type="button" onClick={props.onSignOut}>
                Cerrar sesión
              </button>
            </>
          )}
        </Show>
        <Show when={props.onResetLocalCache}>
          <button
            class="btn btn-xs"
            type="button"
            onClick={() => props.onResetLocalCache?.()}
            title="Borra IndexedDB y récords Ghost en localStorage manteniendo tu sesión iniciada"
          >
            Limpiar caché local
          </button>
        </Show>
      </div>
    </aside>
  );
}
