/**
 * @adr ADR-0005 (Open Badges 3.0 + LinkedIn Add-to-Profile)
 * @nfr NFR-08 (0 PII in public URLs)
 */

export interface LinkedInBadgeInput {
  readonly badgeId: string;
  readonly trackType: string;
  readonly physicalStandard: string;
  readonly netWpm: number;
  readonly accuracyPct: number;
  readonly publicVerifyUrl: string;
  readonly createTimeIso: string;
}

const TRACK_LABELS: Record<string, string> = {
  fundamentos: "Fundamentos",
  positivo: "Aprendizaje Positivo",
  poesia: "Poesía y Saltos",
  correo: "Correos Ejecutivos",
  codigo: "Código (C/C++/Lisp)",
  ai_agents: "AI Agents (JSON/CLI)",
  noticias: "Noticias Diarias",
  certificacion: "Certificación Oficial"
};

export function formatTrackLabel(trackType: string): string {
  return TRACK_LABELS[trackType] ?? trackType;
}

/**
 * Generates an official LinkedIn "Add to Profile" certification URL
 * (https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&...).
 */
export function buildLinkedInAddToProfileUrl(badge: LinkedInBadgeInput): string {
  const issued = new Date(badge.createTimeIso);
  const safeDate = Number.isNaN(issued.getTime()) ? new Date() : issued;
  const issueYear = String(safeDate.getUTCFullYear());
  const issueMonth = String(safeDate.getUTCMonth() + 1);

  const trackName = formatTrackLabel(badge.trackType);
  const name = `Mecanografía Certificada — ${trackName} (${Math.round(badge.netWpm)} WPM · ${badge.accuracyPct.toFixed(1)}% · ${badge.physicalStandard})`;

  const params = new URLSearchParams({
    startTask: "CERTIFICATION_NAME",
    name,
    organizationName: "APP-Mecanografia",
    issueYear,
    issueMonth,
    certUrl: badge.publicVerifyUrl,
    certId: badge.badgeId
  });

  return `https://www.linkedin.com/profile/add?${params.toString()}`;
}
