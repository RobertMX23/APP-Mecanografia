/**
 * @adr ADR-0001, ADR-0006
 * @contract docs/arquitectura/inventario-variables-contratos.md
 */

import { AI_ERA_CAPSULES } from "./tracks/ai-era.js";
import { BILINGUAL_CAPSULES } from "./tracks/bilingue.js";
import { CODE_CAPSULES } from "./tracks/codigo.js";
import { PROGRESSIVE_CAPSULES } from "./tracks/progresivo.js";
import type { SeedContentCapsule, TrackType } from "./types.js";

export * from "./types.js";
export * from "./catalog-loader.js";
export { PROGRESSIVE_CAPSULES } from "./tracks/progresivo.js";
export { CODE_CAPSULES } from "./tracks/codigo.js";
export { AI_ERA_CAPSULES } from "./tracks/ai-era.js";
export { BILINGUAL_CAPSULES } from "./tracks/bilingue.js";

export const ALL_SEED_CAPSULES: readonly SeedContentCapsule[] = [
  ...PROGRESSIVE_CAPSULES,
  ...CODE_CAPSULES,
  ...AI_ERA_CAPSULES,
  ...BILINGUAL_CAPSULES
];

export function getCapsulesByTrack(track: TrackType): readonly SeedContentCapsule[] {
  return ALL_SEED_CAPSULES.filter((c) => c.trackType === track);
}

export function getCapsuleById(capsuleId: string): SeedContentCapsule | undefined {
  return ALL_SEED_CAPSULES.find((c) => c.capsuleId === capsuleId);
}
