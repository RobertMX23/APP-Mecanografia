/**
 * @adr ADR-0001, ADR-0006
 * @contract docs/arquitectura/diagramas/core-hexagonal-c4.md
 */

import { resolveFingerForCode } from "./fingers.js";
import { getLayoutLabels, SUPPORTED_LAYOUT_IDS } from "./logical.js";
import { getPhysicalGeometry } from "./physical.js";
import type { KeyboardLayoutPort } from "./types.js";

export * from "./types.js";
export { getPhysicalGeometry } from "./physical.js";
export { resolveFingerForCode } from "./fingers.js";
export {
  getLayoutLabels,
  SUPPORTED_LAYOUT_IDS,
  resolveCodeForChar,
  formatCodeDisplayLabel
} from "./logical.js";

export function createKeyboardLayoutService(): KeyboardLayoutPort {
  return {
    getPhysicalGeometry,
    resolveFingerForCode,
    getLayoutLabels
  };
}
