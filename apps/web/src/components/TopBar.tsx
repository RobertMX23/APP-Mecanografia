/**
 * @adr ADR-0002
 * @contract docs/arquitectura/estandar-ui-ux.md
 */

import { For, Show } from "solid-js";
import {
  SUPPORTED_LAYOUT_IDS,
  type PhysicalStandard
} from "@app-mecanografia/keyboard-layouts";
import type { AuthSession } from "../adapters/firebase-auth.js";

export type UiTheme = "dark" | "light" | "terminal";

export interface TopBarProps {
  readonly physical: () => PhysicalStandard;
  readonly layoutId: () => string;
  readonly theme: () => UiTheme;
  readonly authUser: () => AuthSession | null;
  readonly onPhysicalChange: (next: PhysicalStandard) => void;
  readonly onLayoutChange: (next: string) => void;
  readonly onThemeChange: (next: UiTheme) => void;
  readonly onOpenAuth: () => void;
}

export function TopBar(props: TopBarProps) {
  return (
    <header class="topbar">
      <div>
        <div class="brand-title">APP-Mecanografia</div>
        <div class="brand-sub">
          Local-First &lt; 16 ms · ANSI / ISO / JIS · Unicode NFC &amp; ASCII
        </div>
      </div>

      <div class="controls-row">
        <select
          aria-label="Estándar físico de teclado"
          value={props.physical()}
          onChange={(e) =>
            props.onPhysicalChange(e.currentTarget.value as PhysicalStandard)
          }
        >
          <option value="ISO">Teclado ISO</option>
          <option value="ANSI">Teclado ANSI</option>
          <option value="JIS">Teclado JIS</option>
        </select>

        <select
          aria-label="Distribución lógica"
          value={props.layoutId()}
          onChange={(e) => props.onLayoutChange(e.currentTarget.value)}
        >
          <For each={SUPPORTED_LAYOUT_IDS}>
            {(id) => <option value={id}>{id}</option>}
          </For>
        </select>

        <select
          aria-label="Tema visual"
          value={props.theme()}
          onChange={(e) => props.onThemeChange(e.currentTarget.value as UiTheme)}
        >
          <option value="dark">Tema Oscuro</option>
          <option value="light">Tema Claro</option>
          <option value="terminal">Tema Terminal</option>
        </select>

        <Show
          when={props.authUser()}
          fallback={
            <button class="btn primary" type="button" onClick={props.onOpenAuth}>
              Ya tengo cuenta
            </button>
          }
        >
          {(user) => (
            <span class="pill-auth" title={user().email}>
              {user().displayName}
            </span>
          )}
        </Show>
      </div>
    </header>
  );
}
