/**
 * @adr ADR-0004, ADR-0006
 * @contract contracts/openapi/v1.yaml (GET/POST /v1/orgs, POST /v1/orgs/{orgId}/members, GET /v1/orgs/{orgId}/analytics)
 * Vista B2B / Bootcamps con Multi-tenancy y RBAC (T-49).
 */

import { For, Show, createEffect, createSignal } from "solid-js";
import type {
  HttpSyncAdapter,
  RemoteOrgAnalyticsDTO,
  RemoteOrganizationDTO
} from "../adapters/http-sync.js";

export interface OrgAnalyticsViewProps {
  readonly isAuthenticated: () => boolean;
  readonly httpSync: HttpSyncAdapter;
  readonly onOpenAuth: (reason: string) => void;
}

export function OrgAnalyticsView(props: OrgAnalyticsViewProps) {
  const [orgs, setOrgs] = createSignal<readonly RemoteOrganizationDTO[]>([]);
  const [selectedOrgId, setSelectedOrgId] = createSignal<string>("");
  const [analytics, setAnalytics] = createSignal<RemoteOrgAnalyticsDTO | null>(null);
  const [notice, setNotice] = createSignal<string | null>(null);
  const [error, setError] = createSignal<string | null>(null);
  const [busy, setBusy] = createSignal(false);

  const [newOrgName, setNewOrgName] = createSignal("");
  const [newOrgPlan, setNewOrgPlan] = createSignal<"team" | "bootcamp" | "enterprise">("bootcamp");
  const [memberEmail, setMemberEmail] = createSignal("");
  const [memberName, setMemberName] = createSignal("");
  const [memberRole, setMemberRole] = createSignal<"member" | "instructor" | "admin">("member");

  const loadAnalytics = async (orgId: string) => {
    if (!orgId) return;
    setError(null);
    const res = await props.httpSync.fetchOrgAnalytics(orgId);
    if (res.ok && res.analytics) {
      setAnalytics(res.analytics);
    } else {
      setAnalytics(null);
      setError(res.error ?? "No se pudieron cargar las métricas del tenant.");
    }
  };

  const refreshOrgs = async () => {
    if (!props.isAuthenticated()) return;
    const res = await props.httpSync.listMyOrganizations();
    if (res.ok) {
      setOrgs(res.organizations);
      if (res.organizations.length > 0) {
        const nextId = selectedOrgId() || res.organizations[0]!.org_id;
        setSelectedOrgId(nextId);
        await loadAnalytics(nextId);
      }
    }
  };

  createEffect(() => {
    if (props.isAuthenticated()) {
      void refreshOrgs();
    }
  });

  const handleCreateOrg = async (ev: Event) => {
    ev.preventDefault();
    if (!newOrgName().trim()) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const slug = newOrgName()
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    const res = await props.httpSync.createOrganization({
      displayName: newOrgName().trim(),
      slug: `${slug}-${Date.now().toString(36).slice(-4)}`,
      planTier: newOrgPlan()
    });
    setBusy(false);
    if (res.ok && res.org) {
      setNewOrgName("");
      setNotice(`Organización "${res.org.display_name}" creada con rol owner.`);
      setSelectedOrgId(res.org.org_id);
      await refreshOrgs();
    } else {
      setError(res.error ?? "No se pudo crear la organización.");
    }
  };

  const handleAddMember = async (ev: Event) => {
    ev.preventDefault();
    const orgId = selectedOrgId();
    if (!orgId || !memberEmail().trim()) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    const res = await props.httpSync.addOrganizationMember(orgId, {
      userId: memberEmail().trim(),
      email: memberEmail().trim(),
      displayName: memberName().trim() || memberEmail().trim(),
      role: memberRole()
    });
    setBusy(false);
    if (res.ok) {
      setMemberEmail("");
      setMemberName("");
      setNotice("Miembro agregado al tenant.");
      await loadAnalytics(orgId);
    } else {
      setError(res.error ?? "No se pudo agregar al miembro.");
    }
  };

  const activeOrg = () => orgs().find((o) => o.org_id === selectedOrgId()) ?? null;

  return (
    <section class="page-panel" aria-label="Equipos B2B y Bootcamps">
      <div class="page-header">
        <div>
          <h1 class="page-title">Equipos B2B & Bootcamps (Multi-Tenant + RBAC)</h1>
          <p class="page-subtitle">
            Aislamiento por <code>org_id</code>, control de acceso por rol (
            <code>owner | admin | instructor | member</code>) y analítica agregada del grupo.
          </p>
        </div>
      </div>

      <Show
        when={props.isAuthenticated()}
        fallback={
          <div class="diag-box">
            <h3 style={{ margin: "0 0 8px" }}>Acceso B2B / Bootcamps</h3>
            <p class="page-subtitle" style={{ "margin-bottom": "12px" }}>
              Inicia sesión para crear una organización, invitar instructores/alumnos con RBAC y consultar el panel analítico multi-tenant.
            </p>
            <button
              class="btn primary"
              type="button"
              onClick={() => props.onOpenAuth("Inicia sesión para administrar equipos B2B y Bootcamps.")}
            >
              Iniciar sesión →
            </button>
          </div>
        }
      >
        <Show when={notice()}>
          {(n) => <div class="cert-banner cert-banner-ok">{n()}</div>}
        </Show>
        <Show when={error()}>
          {(err) => <div class="cert-banner cert-banner-err">{err()}</div>}
        </Show>

        {/* Crear organización / seleccionar tenant */}
        <div class="summary-diag-grid">
          <form class="diag-box" onSubmit={(e) => void handleCreateOrg(e)}>
            <span class="mode-tag cyan">Nuevo Tenant</span>
            <h3 style={{ margin: "8px 0 8px" }}>Crear Bootcamp / Organización</h3>
            <div class="cert-controls">
              <input
                class="text-input"
                type="text"
                placeholder="Ej. Bootcamp Ingeniería MX"
                value={newOrgName()}
                onInput={(e) => setNewOrgName(e.currentTarget.value)}
              />
              <select
                class="select-control"
                value={newOrgPlan()}
                onChange={(e) =>
                  setNewOrgPlan(e.currentTarget.value as "team" | "bootcamp" | "enterprise")
                }
              >
                <option value="bootcamp">Bootcamp</option>
                <option value="team">Team</option>
                <option value="enterprise">Enterprise</option>
              </select>
              <button class="btn primary" type="submit" disabled={busy()}>
                Crear Tenant
              </button>
            </div>
          </form>

          <div class="diag-box">
            <span class="mode-tag green">Tenant Activo</span>
            <h3 style={{ margin: "8px 0 8px" }}>Mis Organizaciones ({orgs().length})</h3>
            <Show
              when={orgs().length > 0}
              fallback={
                <p class="page-subtitle" style={{ margin: 0 }}>
                  Aún no perteneces a ninguna organización. Crea la primera a la izquierda.
                </p>
              }
            >
              <div class="cert-controls">
                <select
                  class="select-control"
                  value={selectedOrgId()}
                  onChange={(e) => {
                    const id = e.currentTarget.value;
                    setSelectedOrgId(id);
                    void loadAnalytics(id);
                  }}
                >
                  <For each={orgs()}>
                    {(o) => (
                      <option value={o.org_id}>
                        {o.display_name} ({o.plan_tier} · rol: {o.role})
                      </option>
                    )}
                  </For>
                </select>
                <Show when={activeOrg()}>
                  {(o) => <span class="mode-tag cyan">RBAC: {o().role.toUpperCase()}</span>}
                </Show>
              </div>
            </Show>
          </div>
        </div>

        {/* Panel Analítico del Tenant */}
        <Show when={analytics()}>
          {(a) => (
            <div class="cert-section">
              <h2 class="section-heading">Analítica Consolidada — {a().display_name}</h2>
              <div class="arcade-hud">
                <div class="arcade-stat">
                  <span class="arcade-stat-lbl">Miembros</span>
                  <strong class="arcade-stat-val">{a().member_count}</strong>
                </div>
                <div class="arcade-stat">
                  <span class="arcade-stat-lbl">Sesiones Totales</span>
                  <strong class="arcade-stat-val">{a().total_sessions}</strong>
                </div>
                <div class="arcade-stat">
                  <span class="arcade-stat-lbl">WPM Promedio</span>
                  <strong class="arcade-stat-val accent">{a().avg_net_wpm.toFixed(1)}</strong>
                </div>
                <div class="arcade-stat">
                  <span class="arcade-stat-lbl">Precisión Grupo</span>
                  <strong class="arcade-stat-val">{a().avg_accuracy_pct.toFixed(1)}%</strong>
                </div>
                <div class="arcade-stat">
                  <span class="arcade-stat-lbl">Medallas Ed25519</span>
                  <strong class="arcade-stat-val">🏆 {a().certified_badges}</strong>
                </div>
              </div>

              <Show when={a().top_weak_bigrams.length > 0}>
                <div class="arcade-weak-bar">
                  <span class="arcade-weak-title">Bigramas más lentos del grupo:</span>
                  <For each={a().top_weak_bigrams}>
                    {(bg) => (
                      <span class="mode-tag amber">
                        {bg.bigram_key} · {bg.avg_iki_ms} ms
                      </span>
                    )}
                  </For>
                </div>
              </Show>

              <Show when={a().caller_role === "owner" || a().caller_role === "admin"}>
                <form class="diag-box" onSubmit={(e) => void handleAddMember(e)}>
                  <h3 style={{ margin: "0 0 8px" }}>Invitar / Asignar Rol RBAC</h3>
                  <div class="cert-controls">
                    <input
                      class="text-input"
                      type="text"
                      placeholder="Email o User ID del miembro"
                      value={memberEmail()}
                      onInput={(e) => setMemberEmail(e.currentTarget.value)}
                    />
                    <input
                      class="text-input"
                      type="text"
                      placeholder="Nombre visible (opcional)"
                      value={memberName()}
                      onInput={(e) => setMemberName(e.currentTarget.value)}
                    />
                    <select
                      class="select-control"
                      value={memberRole()}
                      onChange={(e) =>
                        setMemberRole(e.currentTarget.value as "member" | "instructor" | "admin")
                      }
                    >
                      <option value="member">Member (Alumno)</option>
                      <option value="instructor">Instructor (Analítica)</option>
                      <option value="admin">Admin (Gestión)</option>
                    </select>
                    <button class="btn primary" type="submit" disabled={busy()}>
                      Agregar
                    </button>
                  </div>
                </form>
              </Show>

              <div class="diag-box">
                <h3 style={{ margin: "0 0 10px" }}>Avance por Miembro</h3>
                <div style={{ "overflow-x": "auto" }}>
                  <table class="b2b-table">
                    <thead>
                      <tr>
                        <th>Miembro</th>
                        <th>Rol RBAC</th>
                        <th>Sesiones</th>
                        <th>WPM Neto</th>
                        <th>Precisión</th>
                        <th>Badges</th>
                      </tr>
                    </thead>
                    <tbody>
                      <For each={a().members}>
                        {(m) => (
                          <tr>
                            <td>{m.display_name}</td>
                            <td><code>{m.role}</code></td>
                            <td>{m.total_sessions}</td>
                            <td>{m.avg_net_wpm.toFixed(1)}</td>
                            <td>{m.avg_accuracy_pct.toFixed(1)}%</td>
                            <td>{m.badges_count}</td>
                          </tr>
                        )}
                      </For>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </Show>
      </Show>
    </section>
  );
}
