/**
 * @adr ADR-0001, ADR-0006
 * @contract contracts/schemas/session-dto.schema.json
 * @nfr NFR-01 (<16ms local-first, 0 DOM imports)
 */

export type PhysicalStandard = "ANSI" | "ISO" | "JIS";
export type CharsetMode = "ascii" | "unicode";

export type FingerId =
  | "left-pinky"
  | "left-ring"
  | "left-middle"
  | "left-index"
  | "left-thumb"
  | "right-thumb"
  | "right-index"
  | "right-middle"
  | "right-ring"
  | "right-pinky";

export interface KeyGeometry {
  readonly code: string;
  readonly row: number;
  readonly col: number;
  readonly widthUnits: number;
  readonly isHomeRow?: boolean;
}

export interface KeyLabel {
  readonly normal: string;
  readonly shift?: string;
  readonly altGr?: string;
  readonly isDeadKey?: boolean;
}

export interface KeyboardLayoutPort {
  getPhysicalGeometry(standard: PhysicalStandard): readonly KeyGeometry[];
  resolveFingerForCode(code: string, standard: PhysicalStandard): FingerId | null;
  getLayoutLabels(layoutId: string): ReadonlyMap<string, KeyLabel>;
}
