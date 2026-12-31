/**
 * @adr ADR-0005 (Certificación Antifraude IKI + Ed25519 + Open Badges 3.0)
 * @contract contracts/openapi/v1.yaml (POST /v1/certifications/challenges, POST /v1/certifications/verify, GET /v1/badges/{id}/verify)
 * @nfr NFR-07, NFR-08 (0 PII en credenciales públicas)
 */

import { For, Show, createSignal } from "solid-js";
import type { TrackType } from "@app-mecanografia/content-packs";
import type {
  BadgeVerifyResponseDTO,
  RemoteSkillBadgeDTO
} from "../adapters/http-sync.js";
import type { StoredGuestSession } from "../adapters/indexeddb-storage.js";
import {
  buildLinkedInAddToProfileUrl,
  formatTrackLabel
} from "../utils/linkedin.js";

export interface CertificationFeedback {
  readonly kind: "success" | "error";
  readonly message: string;
  readonly badge?: RemoteSkillBadgeDTO;
}

export interface BadgesViewProps {
  readonly isAuthenticated: () => boolean;
  readonly badges: () => readonly RemoteSkillBadgeDTO[];
  readonly history: () => readonly StoredGuestSession[];
  readonly certBusy: () => boolean;
  readonly certFeedback: () => CertificationFeedback | null;
  readonly onStartChallenge: (track: TrackType) => void;
  readonly onVerifyBadgePublic: (badgeId: string) => Promise<{
    readonly ok: boolean;
    readonly verification: BadgeVerifyResponseDTO | null;
    readonly error?: string;
  }>;
  readonly onOpenAuth: (reason: string) => void;
  readonly onGoPractice: () => void;
}

const CERT_TRACKS: ReadonlyArray<{ readonly id: TrackType; readonly label: string }> = [
  { id: "fundamentos", label: "Fundamentos (Fila guía)" },
  { id: "positivo", label: "Aprendizaje Positivo" },
  { id: "poesia", label: "Poesía y Saltos (Unicode NFC)" },
  { id: "correo", label: "Correos Ejecutivos" },
  { id: "codigo", label: "Código (C / C++ / Lisp)" },
  { id: "ai_agents", label: "AI Agents (JSON / CLI)" }
];

export function BadgesView(props: BadgesViewProps) {
  const [selectedTrack, setSelectedTrack] = createSignal<TrackType>("fundamentos");
  const [verifyInput, setVerifyInput] = createSignal("");
  const [verifyBusy, setVerifyBusy] = createSignal(false);
  const [verifyResult, setVerifyResult] = createSignal<BadgeVerifyResponseDTO | null>(null);
  const [verifyError, setVerifyError] = createSignal<string | null>(null);
  const [copiedId, setCopiedId] = createSignal<string | null>(null);

  const certifiableLocalCount = () =>
    props.history().filter(
      (s) => s.summary.accuracyPct >= 95 && s.summary.integrityScore >= 0.85
    ).length;

  const runPublicVerify = async (badgeId: string) => {
    setVerifyInput(badgeId);
    setVerifyBusy(true);
    setVerifyError(null);
    setVerifyResult(null);
    const res = await props.onVerifyBadgePublic(badgeId);
    setVerifyBusy(false);
    if (res.ok && res.verification) {
      setVerifyResult(res.verification);
    } else {
      setVerifyError(res.error ?? "No se pudo verificar la insignia.");
    }
  };

  const copyVerifyUrl = async (badge: RemoteSkillBadgeDTO) => {
    try {
      const origin = window.location.origin;
      const fullUrl = badge.public_verify_url.startsWith("http")
        ? badge.public_verify_url
        : `${origin}${badge.public_verify_url}`;
      await navigator.clipboard.writeText(fullUrl);
      setCopiedId(badge.badge_id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // clipboard unavailable
    }
  };

  return (
    <section class="page-panel" aria-label="Medallas y Certificación Ed25519">
      <div class="page-header">
        <div>
          <h1 class="page-title">Medallas y Certificación LinkedIn</h1>
          <p class="page-subtitle">
            Credenciales verificables <strong>Open Badges 3.0</strong> firmadas con{" "}
            <strong>Ed25519</strong> y auditoría antifraude IKI síncrona (<code>&lt; 50 ms</code>, 0 PII).
          </p>
        </div>
        <button class="btn" type="button" onClick={props.onGoPractice}>
          Ir a Práctica →
        </button>
      </div>

      {/* Feedback reciente de examen */}
      <Show when={props.certFeedback()}>
        {(fb) => (
          <div
            class={`cert-banner ${fb().kind === "success" ? "cert-banner-ok" : "cert-banner-err"}`}
            role="status"
          >
            <strong>
              {fb().kind === "success" ? "🏆 ¡Insignia Ed25519 emitida!" : "⚠️ Certificación no aprobada"}
            </strong>
            <span>{fb().message}</span>
          </div>
        )}
      </Show>

      {/* Bloque 1: Iniciar Examen Oficial */}
      <div class="summary-diag-grid">
        <div class="diag-box">
          <span class="mode-tag cyan">Examen Oficial · ADR-0005</span>
          <h3 style={{ margin: "8px 0 6px" }}>Solicitar Reto de Certificación</h3>
          <p class="page-subtitle" style={{ "margin-bottom": "12px" }}>
            Se emite un <code>challenge_id</code> de un solo uso (<code>409 Conflict</code> anti-replay).
            Requisitos: precisión <strong>≥ 95%</strong>, cadencia humana IKI (<strong>≥ 85%</strong>) y sin copiar/pegar.
          </p>

          <div class="cert-controls">
            <select
              class="select-control"
              aria-label="Track a certificar"
              value={selectedTrack()}
              onChange={(e) => setSelectedTrack(e.currentTarget.value as TrackType)}
            >
              <For each={CERT_TRACKS}>
                {(t) => <option value={t.id}>{t.label}</option>}
              </For>
            </select>

            <Show
              when={props.isAuthenticated()}
              fallback={
                <button
                  class="btn primary"
                  type="button"
                  onClick={() =>
                    props.onOpenAuth(
                      "Inicia sesión o crea tu cuenta gratis para presentar un examen oficial y emitir tu insignia Ed25519 para LinkedIn."
                    )
                  }
                >
                  Iniciar sesión para certificarte →
                </button>
              }
            >
              <button
                class="btn primary"
                type="button"
                disabled={props.certBusy()}
                onClick={() => props.onStartChallenge(selectedTrack())}
              >
                {props.certBusy() ? "Generando reto..." : "Iniciar Examen Oficial →"}
              </button>
            </Show>
          </div>
        </div>

        <div class="diag-box">
          <span class="mode-tag green">Elegibilidad & Estado</span>
          <h3 style={{ margin: "8px 0 6px" }}>
            {props.badges().length}{" "}
            {props.badges().length === 1 ? "medalla oficial emitida" : "medallas oficiales emitidas"}
          </h3>
          <p class="page-subtitle">
            Tienes <strong>{certifiableLocalCount()}</strong>{" "}
            {certifiableLocalCount() === 1 ? "sesión de práctica elegible" : "sesiones de práctica elegibles"}{" "}
            (precisión ≥ 95% e integridad IKI ≥ 85%). Cada insignia emitida se firma con Ed25519 y se guarda en PostgreSQL.
          </p>
        </div>
      </div>

      {/* Bloque 2: Mis Medallas Emitidas */}
      <div class="cert-section">
        <h2 class="section-heading">Mis Medallas Emitidas (Open Badges 3.0)</h2>
        <Show
          when={props.badges().length > 0}
          fallback={
            <div class="diag-box">
              <p class="page-subtitle" style={{ margin: 0 }}>
                Aún no tienes insignias emitidas. Elige un track arriba y completa un{" "}
                <strong>Examen Oficial</strong> para obtener tu primera credencial verificable y añadirla a LinkedIn.
              </p>
            </div>
          }
        >
          <div class="badge-grid">
            <For each={props.badges()}>
              {(badge) => {
                const linkedInUrl = buildLinkedInAddToProfileUrl({
                  badgeId: badge.badge_id,
                  trackType: badge.track_type,
                  physicalStandard: badge.physical_standard,
                  netWpm: badge.net_wpm,
                  accuracyPct: badge.accuracy_pct,
                  publicVerifyUrl: badge.public_verify_url,
                  createTimeIso: badge.create_time
                });
                return (
                  <article class="badge-card">
                    <div class="badge-card-top">
                      <span class="mode-tag green">Ed25519 Verificable</span>
                      <span class="badge-std">{badge.physical_standard}</span>
                    </div>
                    <h3 class="badge-title">{formatTrackLabel(badge.track_type)}</h3>
                    <div class="badge-metrics">
                      <div>
                        <span class="badge-metric-val">{badge.net_wpm.toFixed(1)}</span>
                        <span class="badge-metric-lbl">WPM Neto</span>
                      </div>
                      <div>
                        <span class="badge-metric-val">{badge.accuracy_pct.toFixed(1)}%</span>
                        <span class="badge-metric-lbl">Precisión</span>
                      </div>
                    </div>
                    <p class="badge-meta">
                      ID: <code>{badge.badge_id.slice(0, 18)}…</code> · Firma:{" "}
                      <code>{badge.signature_hash.slice(0, 14)}…</code>
                    </p>
                    <div class="badge-actions">
                      <a
                        class="btn primary"
                        href={linkedInUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Añadir a LinkedIn ↗
                      </a>
                      <button
                        class="btn"
                        type="button"
                        onClick={() => void runPublicVerify(badge.badge_id)}
                      >
                        Verificar firma
                      </button>
                      <button
                        class="btn"
                        type="button"
                        onClick={() => void copyVerifyUrl(badge)}
                      >
                        {copiedId() === badge.badge_id ? "¡Copiado!" : "Copiar URL"}
                      </button>
                    </div>
                  </article>
                );
              }}
            </For>
          </div>
        </Show>
      </div>

      {/* Bloque 3: Verificador Público Criptográfico (0 PII) */}
      <div class="cert-section">
        <h2 class="section-heading">Verificador Público Ed25519 (Sin Login · 0 PII)</h2>
        <div class="diag-box">
          <div class="cert-controls">
            <input
              class="text-input"
              type="text"
              placeholder="Pega un badge_id UUID para verificar su firma Ed25519..."
              value={verifyInput()}
              onInput={(e) => setVerifyInput(e.currentTarget.value)}
            />
            <button
              class="btn primary"
              type="button"
              disabled={verifyBusy()}
              onClick={() => void runPublicVerify(verifyInput())}
            >
              {verifyBusy() ? "Verificando..." : "Verificar Ed25519"}
            </button>
          </div>

          <Show when={verifyError()}>
            {(err) => <p class="cert-error-text">{err()}</p>}
          </Show>

          <Show when={verifyResult()}>
            {(v) => (
              <div class={`verify-card ${v().verified ? "verify-ok" : "verify-fail"}`}>
                <div class="verify-card-header">
                  <strong>
                    {v().verified
                      ? "✅ Firma criptográfica Ed25519 VÁLIDA (Open Badges 3.0)"
                      : "❌ Firma inválida o alterada"}
                  </strong>
                  <span>0 PII expuestos</span>
                </div>
                <p class="page-subtitle" style={{ margin: "6px 0 0" }}>
                  Titular: <strong>{v().display_name}</strong> · Track:{" "}
                  <strong>{formatTrackLabel(v().track_type)}</strong> ·{" "}
                  <strong>{v().net_wpm.toFixed(1)} WPM</strong> ·{" "}
                  <strong>{v().accuracy_pct.toFixed(1)}%</strong> ({v().physical_standard})
                </p>
                <p class="badge-meta" style={{ margin: "6px 0 0" }}>
                  Llave pública Ed25519: <code>{v().public_key_ed25519}</code>
                </p>
              </div>
            )}
          </Show>
        </div>
      </div>
    </section>
  );
}
