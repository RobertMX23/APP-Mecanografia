/**
 * @adr ADR-0002, ADR-0004
 * @contract docs/arquitectura/diagramas/user-happy-path.md (U1 -> U2 -> U3)
 * Landing Page pública de entrada (sin sidebar): Try-before-Login o Login directo.
 */

import type { UiTheme } from "../components/TopBar.js";

export interface LandingViewProps {
  readonly theme: () => UiTheme;
  readonly capsuleCount: number;
  readonly guestSessionCount: () => number;
  readonly onThemeChange: (next: UiTheme) => void;
  readonly onStartGuest: () => void;
  readonly onOpenAuth: () => void;
}

export function LandingView(props: LandingViewProps) {
  return (
    <div class="landing-shell">
      <header class="landing-nav">
        <div class="landing-brand">
          <span class="sidebar-logo">AM</span>
          <div>
            <div class="brand-title">APP-Mecanografia</div>
            <div class="brand-sub">Local-First &lt; 16 ms · ANSI / ISO / JIS</div>
          </div>
        </div>

        <div class="controls-row">
          <select
            aria-label="Tema visual"
            value={props.theme()}
            onChange={(e) => props.onThemeChange(e.currentTarget.value as UiTheme)}
          >
            <option value="dark">Tema Oscuro</option>
            <option value="light">Tema Claro</option>
            <option value="terminal">Tema Terminal</option>
          </select>
          <button class="btn" type="button" onClick={props.onOpenAuth}>
            Ya tengo cuenta
          </button>
          <button class="btn primary" type="button" onClick={props.onStartGuest}>
            Probar gratis →
          </button>
        </div>
      </header>

      <main class="landing-hero">
        <span class="landing-kicker">
          Motor Hexagonal &lt; 16 ms · {props.capsuleCount} ejercicios offline · Unicode NFC &amp; ASCII
        </span>

        <h1 class="landing-headline">
          Domina tu teclado físico, desde fila guía hasta{" "}
          <span class="landing-accent">Código y AI Agents</span>
        </h1>

        <p class="landing-lead">
          Plataforma de mecanografía de latencia cero con soporte nativo para teclados{" "}
          <strong>ANSI, ISO (Español) y JIS</strong>. Practica ahora sin registro o inicia
          sesión para sincronizar tu historial, repasar teclas débiles y prepararte para
          certificación verificable.
        </p>

        <div class="landing-actions">
          <button class="btn primary btn-lg" type="button" onClick={props.onStartGuest}>
            Probar gratis sin registro →
          </button>
          <button class="btn btn-lg" type="button" onClick={props.onOpenAuth}>
            Iniciar sesión / Crear cuenta
          </button>
        </div>

        <p class="landing-footnote">
          {props.guestSessionCount() > 0
            ? `Detectamos ${props.guestSessionCount()} ${
                props.guestSessionCount() === 1 ? "sesión local" : "sesiones locales"
              } guardadas en este navegador — se fusionarán automáticamente al iniciar sesión.`
            : "Sin tarjeta ni muro de registro. Tu progreso local se conserva en IndexedDB."}
        </p>

        <section class="landing-features" aria-label="Características principales">
          <article class="landing-feature-card">
            <span class="mode-tag">Ergonomía Real</span>
            <h3>Teclados ANSI / ISO / JIS (15.0u)</h3>
            <p>
              Mapa físico exacto con tecla <code>IntlBackslash</code>, guía por dedo y Mapa de
              Calor IKI para detectar tus teclas más lentas.
            </p>
          </article>

          <article class="landing-feature-card">
            <span class="mode-tag cyan">Developer &amp; AI-Era</span>
            <h3>Código C, C++20, Lisp y JSON/CLI</h3>
            <p>
              Entrena delimitadores reales, prompts estructurados, poesía con tildes Unicode NFC
              o pega tu propio texto en <strong>Modo Personalizado</strong>.
            </p>
          </article>

          <article class="landing-feature-card">
            <span class="mode-tag green">Offline-First</span>
            <h3>Latencia &lt; 16 ms sin cortes</h3>
            <p>
              Funciona 100% sin internet y sincroniza tus sesiones de forma idempotente al
              iniciar sesión con <code>Guest Merge</code>.
            </p>
          </article>

          <article class="landing-feature-card">
            <span class="mode-tag amber">Antifraude IKI</span>
            <h3>Métricas reales y Repaso dirigido</h3>
            <p>
              Conserva el historial real de errores tras <code>Backspace</code>, mide WPM/CPM y
              genera cápsulas instantáneas con tus teclas fallidas.
            </p>
          </article>
        </section>
      </main>
    </div>
  );
}
