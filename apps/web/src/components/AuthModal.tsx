/**
 * @adr ADR-0004
 * @contract docs/arquitectura/diagramas/user-happy-path.md (Try-before-Login -> Merge Guest)
 */

import { Show, createSignal } from "solid-js";
import {
  signInWithEmail,
  signUpWithEmail,
  type AuthSession
} from "../adapters/firebase-auth.js";

export interface AuthModalProps {
  readonly open: () => boolean;
  readonly guestSessionCount: () => number;
  readonly gateReason?: () => string | null;
  readonly onClose: () => void;
  readonly onAuthenticated: (session: AuthSession) => void;
}

export function AuthModal(props: AuthModalProps) {
  const [mode, setMode] = createSignal<"login" | "register">("login");
  const [displayName, setDisplayName] = createSignal("");
  const [email, setEmail] = createSignal("");
  const [password, setPassword] = createSignal("");
  const [loading, setLoading] = createSignal(false);
  const [error, setError] = createSignal<string | null>(null);

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const session =
        mode() === "login"
          ? await signInWithEmail(email(), password())
          : await signUpWithEmail(email(), password(), displayName());
      props.onAuthenticated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error de conexión con Auth");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Show when={props.open()}>
      <div class="modal-backdrop" role="dialog" aria-modal="true" aria-label="Autenticación de usuario">
        <div class="modal-card">
          <div class="modal-header">
            <div>
              <h2 class="summary-title">
                {mode() === "login" ? "Iniciar sesión" : "Crear cuenta"}
              </h2>
              <p class="page-subtitle">
                Conectado al Emulador Firebase Auth (<code>localhost:9099</code>) y{" "}
                <code>api-go</code> (proxy same-origin <code>/v1/</code>).
              </p>
            </div>
            <button class="btn" type="button" onClick={props.onClose}>
              Cerrar
            </button>
          </div>

          <div class="auth-tabs">
            <button
              type="button"
              class={`chip${mode() === "login" ? " active" : ""}`}
              onClick={() => {
                setMode("login");
                setError(null);
              }}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              class={`chip${mode() === "register" ? " active" : ""}`}
              onClick={() => {
                setMode("register");
                setError(null);
              }}
            >
              Crear cuenta nueva
            </button>
          </div>

          <Show when={props.gateReason?.()}>
            {(reason) => (
              <div class="auth-gate-banner">
                <strong>🔒 Función bloqueada en Modo Muestra:</strong> {reason()}
              </div>
            )}
          </Show>

          <Show when={props.guestSessionCount() > 0}>
            <div class="auth-merge-note">
              Tus <strong>{props.guestSessionCount()}</strong>{" "}
              {props.guestSessionCount() === 1 ? "sesión local" : "sesiones locales"} de Modo Guest se
              fusionarán automáticamente con tu cuenta (<code>POST /v1/auth/merge-guest</code>).
            </div>
          </Show>

          <form class="auth-form" onSubmit={handleSubmit}>
            <Show when={mode() === "register"}>
              <label class="field-label">
                <span>Nombre visible (AIP-148)</span>
                <input
                  class="text-input"
                  type="text"
                  placeholder="Ej. Roberto García"
                  maxLength={63}
                  value={displayName()}
                  onInput={(e) => setDisplayName(e.currentTarget.value)}
                  required
                />
              </label>
            </Show>

            <label class="field-label">
              <span>Correo electrónico</span>
              <input
                class="text-input"
                type="email"
                placeholder="tu.nombre@dominio.com"
                autocomplete="email"
                value={email()}
                onInput={(e) => setEmail(e.currentTarget.value)}
                required
              />
            </label>

            <label class="field-label">
              <span>Contraseña</span>
              <input
                class="text-input"
                type="password"
                placeholder="Mínimo 6 caracteres"
                autocomplete={mode() === "login" ? "current-password" : "new-password"}
                minLength={6}
                value={password()}
                onInput={(e) => setPassword(e.currentTarget.value)}
                required
              />
            </label>

            <Show when={error()}>
              <div class="auth-error">{error()}</div>
            </Show>

            <button class="btn primary" type="submit" disabled={loading()}>
              {loading()
                ? "Validando JWT..."
                : mode() === "login"
                  ? "Entrar y sincronizar →"
                  : "Crear cuenta y sincronizar →"}
            </button>
          </form>
        </div>
      </div>
    </Show>
  );
}
