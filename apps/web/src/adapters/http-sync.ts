/**
 * @adr ADR-0004, ADR-0006
 * @contract contracts/openapi/v1.yaml (POST /v1/sessions, POST /v1/auth/merge-guest)
 * @nfr NFR-05 (offline-first sync with idempotency + exponential backoff + jitter)
 */

import type {
  KeyboardProfile,
  KeystrokeEvent,
  SessionSummaryDTO
} from "@app-mecanografia/typing-engine";

export interface HttpSyncConfig {
  readonly baseUrl: string;
  readonly getAuthToken: () => Promise<string | null> | string | null;
  readonly fetchImpl?: typeof fetch;
  readonly sleepImpl?: (ms: number) => Promise<void>;
  readonly randomImpl?: () => number;
  readonly maxRetries?: number;
  readonly baseDelayMs?: number;
  readonly maxDelayMs?: number;
}

export interface SyncSessionResult {
  readonly ok: boolean;
  readonly attempts: number;
  readonly status?: number;
  readonly deduplicated?: boolean;
}

export interface RemoteSessionRecordDTO {
  readonly session_id: string;
  readonly capsule_id: string;
  readonly error_policy: string;
  readonly gross_wpm: number;
  readonly net_wpm: number;
  readonly accuracy_pct: number;
  readonly integrity_score: number;
  readonly is_certifiable: boolean;
  readonly create_time: string;
}

export interface RemoteSkillBadgeDTO {
  readonly badge_id: string;
  readonly display_name: string;
  readonly session_id: string;
  readonly capsule_id?: string;
  readonly track_type: string;
  readonly physical_standard: string;
  readonly net_wpm: number;
  readonly accuracy_pct: number;
  readonly integrity_score?: number;
  readonly signature_hash: string;
  readonly public_verify_url: string;
  readonly create_time: string;
}

export interface CertificationChallengeDTO {
  readonly challenge_id: string;
  readonly user_id: string;
  readonly capsule_id: string;
  readonly capsule: {
    readonly capsule_id: string;
    readonly title: string;
    readonly track_type: string;
    readonly language: string;
    readonly charset_mode: "ascii" | "unicode";
    readonly difficulty_level: number;
    readonly validate_newlines: boolean;
    readonly raw_text_nfc: string;
    readonly grapheme_count: number;
    readonly source_type: string;
  };
  readonly create_time: string;
  readonly expire_time: string;
}

export interface BadgeVerifyResponseDTO {
  readonly badge_id: string;
  readonly verified: boolean;
  readonly display_name: string;
  readonly track_type: string;
  readonly physical_standard: string;
  readonly net_wpm: number;
  readonly accuracy_pct: number;
  readonly signature_hash: string;
  readonly public_key_ed25519: string;
  readonly public_verify_url: string;
  readonly create_time: string;
}

export interface RemoteOrganizationDTO {
  readonly org_id: string;
  readonly slug: string;
  readonly display_name: string;
  readonly plan_tier: string;
  readonly role: "owner" | "admin" | "instructor" | "member";
  readonly create_time: string;
}

export interface RemoteOrgMemberMetricDTO {
  readonly user_id: string;
  readonly display_name: string;
  readonly role: string;
  readonly total_sessions: number;
  readonly avg_net_wpm: number;
  readonly avg_accuracy_pct: number;
  readonly badges_count: number;
  readonly joined_at: string;
}

export interface RemoteOrgAnalyticsDTO {
  readonly org_id: string;
  readonly display_name: string;
  readonly plan_tier: string;
  readonly caller_role: string;
  readonly member_count: number;
  readonly total_sessions: number;
  readonly avg_net_wpm: number;
  readonly avg_accuracy_pct: number;
  readonly certified_badges: number;
  readonly top_weak_bigrams: readonly RemoteWeakKeyDTO[];
  readonly members: readonly RemoteOrgMemberMetricDTO[];
  readonly update_time: string;
}

export interface RemoteWeakKeyDTO {
  readonly bigram_key: string;
  readonly avg_iki_ms: number;
  readonly error_rate: number;
}

export interface RemoteDashboardDTO {
  readonly user_id: string;
  readonly display_name: string;
  readonly total_sessions: number;
  readonly avg_net_wpm: number;
  readonly avg_accuracy_pct: number;
  readonly best_net_wpm: number;
  readonly badge_eligible: boolean;
  readonly completed_capsule_ids: readonly string[];
  readonly recent_sessions?: readonly RemoteSessionRecordDTO[];
  readonly weak_keys?: readonly RemoteWeakKeyDTO[];
  readonly badges?: readonly RemoteSkillBadgeDTO[];
}

export interface FetchDashboardResult {
  readonly ok: boolean;
  readonly status: number;
  readonly dashboard: RemoteDashboardDTO | null;
}

export function computeBackoffDelayMs(
  attempt: number,
  baseDelayMs = 250,
  maxDelayMs = 8000,
  randomValue = Math.random()
): number {
  const exp = Math.min(maxDelayMs, baseDelayMs * 2 ** Math.max(0, attempt));
  const jitter = exp * 0.25 * Math.min(1, Math.max(0, randomValue));
  return Math.round(exp + jitter);
}

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

export class HttpSyncAdapter {
  private readonly baseUrl: string;
  private readonly getAuthToken: HttpSyncConfig["getAuthToken"];
  private readonly fetchImpl: typeof fetch;
  private readonly sleepImpl: (ms: number) => Promise<void>;
  private readonly randomImpl: () => number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly maxDelayMs: number;

  constructor(config: HttpSyncConfig) {
    this.baseUrl = config.baseUrl.replace(/\/+$/, "");
    this.getAuthToken = config.getAuthToken;
    // BUG-023: Wrap globalThis.fetch so Chrome never throws "Illegal invocation" on this.fetchImpl(...)
    this.fetchImpl =
      config.fetchImpl ?? ((input, init) => globalThis.fetch(input, init));
    this.sleepImpl = config.sleepImpl ?? defaultSleep;
    this.randomImpl = config.randomImpl ?? Math.random;
    this.maxRetries = config.maxRetries ?? 3;
    this.baseDelayMs = config.baseDelayMs ?? 250;
    this.maxDelayMs = config.maxDelayMs ?? 8000;
  }

  public async syncSession(
    summary: SessionSummaryDTO,
    profileId: string,
    errorPolicy: string,
    keystrokeBatch: readonly KeystrokeEvent[] = []
  ): Promise<SyncSessionResult> {
    const body = {
      session: {
        session_id: summary.sessionId,
        profile_id: profileId,
        capsule_id: summary.capsuleId,
        error_policy: errorPolicy,
        gross_wpm: summary.grossWpm,
        net_wpm: summary.netWpm,
        accuracy_pct: summary.accuracyPct,
        integrity_score: summary.integrityScore,
        is_certifiable: summary.isCertifiable
      },
      keystroke_batch: keystrokeBatch.map((k) => ({
        seq_idx: k.seqIdx,
        timestamp_ms: k.timestampMs,
        iki_ms: k.ikiMs,
        physical_code: k.physicalCode,
        expected_char: k.expectedChar,
        actual_char: k.actualChar,
        is_correct: k.isCorrect,
        is_dead_key_composed: k.isDeadKeyComposed,
        caret_index: k.caretIndex,
        is_correction: Boolean(k.isCorrection)
      }))
    };

    return this.postWithBackoff(
      `${this.baseUrl}/v1/sessions`,
      body,
      summary.sessionId
    );
  }

  public async mergeGuest(params: {
    readonly guestId: string;
    readonly profileId: string;
    readonly profile: KeyboardProfile;
    readonly sessions: readonly SessionSummaryDTO[];
  }): Promise<SyncSessionResult> {
    const body = {
      guest_id: params.guestId,
      profile: {
        profile_id: params.profileId,
        physical_standard: params.profile.physical,
        layout_id: params.profile.layoutId,
        charset_mode: params.profile.charsetMode,
        is_default: true
      },
      sessions: params.sessions.map((s) => ({
        session_id: s.sessionId,
        profile_id: params.profileId,
        capsule_id: s.capsuleId,
        error_policy: "flow",
        gross_wpm: s.grossWpm,
        net_wpm: s.netWpm,
        accuracy_pct: s.accuracyPct,
        integrity_score: s.integrityScore,
        is_certifiable: s.isCertifiable
      }))
    };

    return this.postWithBackoff(
      `${this.baseUrl}/v1/auth/merge-guest`,
      body,
      `merge-${params.guestId}`
    );
  }

  public async fetchDashboard(): Promise<FetchDashboardResult> {
    const token = await this.getAuthToken();
    if (!token) return { ok: false, status: 401, dashboard: null };
    try {
      const res = await this.fetchImpl(`${this.baseUrl}/v1/users/me/dashboard`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      if (!res.ok) return { ok: false, status: res.status, dashboard: null };
      const dashboard = (await res.json()) as RemoteDashboardDTO;
      return { ok: true, status: res.status, dashboard };
    } catch {
      return { ok: false, status: 0, dashboard: null };
    }
  }

  public async createCertificationChallenge(
    trackType: string,
    profileId: string
  ): Promise<{
    readonly ok: boolean;
    readonly status: number;
    readonly challenge: CertificationChallengeDTO | null;
    readonly error?: string;
  }> {
    const token = await this.getAuthToken();
    if (!token) return { ok: false, status: 401, challenge: null, error: "Inicia sesión para certificarte." };
    try {
      const res = await this.fetchImpl(`${this.baseUrl}/v1/certifications/challenges`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          track_type: trackType,
          profile_id: profileId
        })
      });
      if (!res.ok) {
        let msg = `Error HTTP ${res.status}`;
        try {
          const errJson = (await res.json()) as { error?: string };
          if (errJson.error) msg = errJson.error;
        } catch {
          // ignore
        }
        return { ok: false, status: res.status, challenge: null, error: msg };
      }
      const challenge = (await res.json()) as CertificationChallengeDTO;
      return { ok: true, status: res.status, challenge };
    } catch {
      return { ok: false, status: 0, challenge: null, error: "Sin conexión con el servidor de certificación." };
    }
  }

  public async verifyCertification(params: {
    readonly challengeId: string;
    readonly sessionId: string;
    readonly profileId: string;
    readonly trackType: string;
    readonly physicalStandard: string;
    readonly keystrokeBatch: readonly KeystrokeEvent[];
  }): Promise<{
    readonly ok: boolean;
    readonly status: number;
    readonly badge: RemoteSkillBadgeDTO | null;
    readonly error?: string;
  }> {
    const token = await this.getAuthToken();
    if (!token) return { ok: false, status: 401, badge: null, error: "Sesión expirada." };
    try {
      const res = await this.fetchImpl(`${this.baseUrl}/v1/certifications/verify`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          challenge_id: params.challengeId,
          session_id: params.sessionId,
          profile_id: params.profileId,
          track_type: params.trackType,
          physical_standard: params.physicalStandard,
          keystroke_batch: params.keystrokeBatch.map((k) => ({
            seq_idx: k.seqIdx,
            timestamp_ms: k.timestampMs,
            iki_ms: k.ikiMs,
            physical_code: k.physicalCode,
            expected_char: k.expectedChar,
            actual_char: k.actualChar,
            is_correct: k.isCorrect,
            is_dead_key_composed: k.isDeadKeyComposed,
            caret_index: k.caretIndex,
            is_correction: Boolean(k.isCorrection)
          }))
        })
      });
      if (!res.ok) {
        let msg = `Error HTTP ${res.status}`;
        try {
          const errJson = (await res.json()) as { error?: string; reason?: string };
          msg = errJson.reason ?? errJson.error ?? msg;
        } catch {
          // ignore
        }
        return { ok: false, status: res.status, badge: null, error: msg };
      }
      const badge = (await res.json()) as RemoteSkillBadgeDTO;
      return { ok: true, status: res.status, badge };
    } catch {
      return { ok: false, status: 0, badge: null, error: "Error de red al verificar la certificación." };
    }
  }

  public async verifyBadgePublic(badgeId: string): Promise<{
    readonly ok: boolean;
    readonly status: number;
    readonly verification: BadgeVerifyResponseDTO | null;
    readonly error?: string;
  }> {
    const cleanId = badgeId.trim();
    if (!cleanId) return { ok: false, status: 400, verification: null, error: "Ingresa un ID de insignia válido." };
    try {
      const res = await this.fetchImpl(
        `${this.baseUrl}/v1/badges/${encodeURIComponent(cleanId)}/verify`,
        { method: "GET" }
      );
      if (!res.ok) {
        return {
          ok: false,
          status: res.status,
          verification: null,
          error: res.status === 404 ? "Insignia no encontrada." : `Error HTTP ${res.status}`
        };
      }
      const verification = (await res.json()) as BadgeVerifyResponseDTO;
      return { ok: true, status: res.status, verification };
    } catch {
      return { ok: false, status: 0, verification: null, error: "No se pudo contactar al verificador público." };
    }
  }

  public async listMyOrganizations(): Promise<{
    readonly ok: boolean;
    readonly status: number;
    readonly organizations: readonly RemoteOrganizationDTO[];
  }> {
    const token = await this.getAuthToken();
    if (!token) return { ok: false, status: 401, organizations: [] };
    try {
      const res = await this.fetchImpl(`${this.baseUrl}/v1/orgs`, {
        method: "GET",
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) return { ok: false, status: res.status, organizations: [] };
      const json = (await res.json()) as { organizations?: RemoteOrganizationDTO[] };
      return { ok: true, status: res.status, organizations: json.organizations ?? [] };
    } catch {
      return { ok: false, status: 0, organizations: [] };
    }
  }

  public async createOrganization(params: {
    readonly displayName: string;
    readonly slug?: string;
    readonly planTier?: "team" | "bootcamp" | "enterprise";
  }): Promise<{
    readonly ok: boolean;
    readonly status: number;
    readonly org: RemoteOrganizationDTO | null;
    readonly error?: string;
  }> {
    const token = await this.getAuthToken();
    if (!token) return { ok: false, status: 401, org: null, error: "Inicia sesión para crear una organización." };
    try {
      const res = await this.fetchImpl(`${this.baseUrl}/v1/orgs`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          display_name: params.displayName,
          slug: params.slug ?? "",
          plan_tier: params.planTier ?? "bootcamp"
        })
      });
      if (!res.ok) return { ok: false, status: res.status, org: null, error: `Error HTTP ${res.status}` };
      const org = (await res.json()) as RemoteOrganizationDTO;
      return { ok: true, status: res.status, org };
    } catch {
      return { ok: false, status: 0, org: null, error: "Sin conexión con api-go." };
    }
  }

  public async addOrganizationMember(
    orgId: string,
    params: { readonly userId: string; readonly displayName?: string; readonly email?: string; readonly role: string }
  ): Promise<{ readonly ok: boolean; readonly status: number; readonly error?: string }> {
    const token = await this.getAuthToken();
    if (!token) return { ok: false, status: 401, error: "Inicia sesión." };
    try {
      const res = await this.fetchImpl(
        `${this.baseUrl}/v1/orgs/${encodeURIComponent(orgId)}/members`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            user_id: params.userId,
            display_name: params.displayName ?? "",
            email: params.email ?? "",
            role: params.role
          })
        }
      );
      if (!res.ok) {
        return {
          ok: false,
          status: res.status,
          error: res.status === 403 ? "RBAC: se requiere rol owner o admin." : `Error HTTP ${res.status}`
        };
      }
      return { ok: true, status: res.status };
    } catch {
      return { ok: false, status: 0, error: "Sin conexión con api-go." };
    }
  }

  public async fetchOrgAnalytics(orgId: string): Promise<{
    readonly ok: boolean;
    readonly status: number;
    readonly analytics: RemoteOrgAnalyticsDTO | null;
    readonly error?: string;
  }> {
    const token = await this.getAuthToken();
    if (!token) return { ok: false, status: 401, analytics: null, error: "Inicia sesión." };
    try {
      const res = await this.fetchImpl(
        `${this.baseUrl}/v1/orgs/${encodeURIComponent(orgId)}/analytics`,
        {
          method: "GET",
          headers: { Authorization: `Bearer ${token}` }
        }
      );
      if (!res.ok) {
        return {
          ok: false,
          status: res.status,
          analytics: null,
          error:
            res.status === 403
              ? "RBAC (403): se requiere rol owner, admin o instructor en este tenant."
              : `Error HTTP ${res.status}`
        };
      }
      const analytics = (await res.json()) as RemoteOrgAnalyticsDTO;
      return { ok: true, status: res.status, analytics };
    } catch {
      return { ok: false, status: 0, analytics: null, error: "Sin conexión con api-go." };
    }
  }

  private async postWithBackoff(
    url: string,
    payload: unknown,
    idempotencyKey: string
  ): Promise<SyncSessionResult> {
    const token = await this.getAuthToken();
    if (!token) {
      return { ok: false, attempts: 0, status: 401 };
    }

    let attempts = 0;
    for (let retry = 0; retry <= this.maxRetries; retry++) {
      attempts++;
      try {
        const res = await this.fetchImpl(url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
            "Idempotency-Key": idempotencyKey
          },
          body: JSON.stringify(payload)
        });

        if (res.ok) {
          let deduplicated = false;
          try {
            const json = (await res.json()) as { deduplicated?: boolean };
            deduplicated = Boolean(json.deduplicated);
          } catch {
            // response without JSON body
          }
          return { ok: true, attempts, status: res.status, deduplicated };
        }

        // Do not retry non-transient 4xx errors (except 429 Too Many Requests)
        if (res.status >= 400 && res.status < 500 && res.status !== 429) {
          return { ok: false, attempts, status: res.status };
        }

        if (retry < this.maxRetries) {
          const waitMs = computeBackoffDelayMs(
            retry,
            this.baseDelayMs,
            this.maxDelayMs,
            this.randomImpl()
          );
          await this.sleepImpl(waitMs);
        } else {
          return { ok: false, attempts, status: res.status };
        }
      } catch {
        if (retry < this.maxRetries) {
          const waitMs = computeBackoffDelayMs(
            retry,
            this.baseDelayMs,
            this.maxDelayMs,
            this.randomImpl()
          );
          await this.sleepImpl(waitMs);
        } else {
          return { ok: false, attempts };
        }
      }
    }

    return { ok: false, attempts };
  }
}
