/**
 * @adr ADR-0005
 * @contract docs/pm/sprint-03.5-catalogo-vistas.md (VIEW-05 Medallas & VIEW-06 Competencia/Arcade)
 */

import { Show } from "solid-js";
import type { StoredGuestSession } from "../adapters/indexeddb-storage.js";

export interface RoadmapViewProps {
  readonly mode: "medallas" | "arcade";
  readonly history: () => readonly StoredGuestSession[];
  readonly onGoPractice: () => void;
}

export function RoadmapView(props: RoadmapViewProps) {
  const certifiableCount = () =>
    props.history().filter(
      (s) => s.summary.accuracyPct >= 95 && s.summary.integrityScore >= 0.85
    ).length;

  return (
    <section class="page-panel" aria-label={props.mode === "medallas" ? "Medallas" : "Competencia y Arcade"}>
      <Show
        when={props.mode === "medallas"}
        fallback={
          <>
            <div class="page-header">
              <div>
                <h1 class="page-title">Competencia, Ghost y Modo Arcade</h1>
                <p class="page-subtitle">
                  Próximas capacidades planificadas en Fase 2 (`T-41`) y Fase 3 (`T-45`) del Plan Maestro.
                </p>
              </div>
              <button class="btn primary" type="button" onClick={props.onGoPractice}>
                Volver a Práctica →
              </button>
            </div>
            <div class="summary-diag-grid">
              <div class="diag-box">
                <span class="mode-tag cyan">Fase 2 · T-41</span>
                <h3 style={{ margin: "8px 0 4px" }}>Ghost Caret Asíncrono</h3>
                <p class="page-subtitle">
                  Compite contra tu mejor marca personal o un fantasma de referencia reproducido en tiempo real sin lag.
                </p>
              </div>
              <div class="diag-box">
                <span class="mode-tag amber">Fase 3 · T-45</span>
                <h3 style={{ margin: "8px 0 4px" }}>WordTris / CodeTris (Canvas 2D)</h3>
                <p class="page-subtitle">
                  Modo arcade adaptativo que inyecta automáticamente tus teclas débiles IKI en bloques descendentes.
                </p>
              </div>
            </div>
          </>
        }
      >
        <div class="page-header">
          <div>
            <h1 class="page-title">Medallas y Certificación LinkedIn</h1>
            <p class="page-subtitle">
              Credenciales verificables <strong>Open Badges 3.0</strong> firmadas con Ed25519 y auditoría antifraude IKI (`ADR-0005` — Fase 2 `T-42`–`T-44`).
            </p>
          </div>
          <button class="btn primary" type="button" onClick={props.onGoPractice}>
            Seguir entrenando →
          </button>
        </div>

        <div class="summary-diag-grid">
          <div class="diag-box">
            <span class="mode-tag green">Progreso Local</span>
            <h3 style={{ margin: "8px 0 4px" }}>
              {certifiableCount()} {certifiableCount() === 1 ? "sesión elegible" : "sesiones elegibles"}
            </h3>
            <p class="page-subtitle">
              Sesiones con precisión ≥ 95% e integridad IKI ≥ 85% ya registradas en tu historial local.
            </p>
          </div>
          <div class="diag-box">
            <span class="mode-tag">Fase 2 · ADR-0005</span>
            <h3 style={{ margin: "8px 0 4px" }}>Emisión Oficial Open Badges 3.0</h3>
            <p class="page-subtitle">
              Al activar autenticación GCP Identity Platform, podrás solicitar un challenge de un solo uso y publicar tu insignia verificable en LinkedIn.
            </p>
          </div>
        </div>
      </Show>
    </section>
  );
}
