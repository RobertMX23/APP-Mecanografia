/**
 * @adr ADR-0001
 * @contract docs/arquitectura/diagramas/core-hexagonal-c4.md
 * @nfr NFR-01 (<16ms high-resolution clock)
 */

import type { ClockPort } from "@app-mecanografia/typing-engine";

export class BrowserClockAdapter implements ClockPort {
  public nowMs(): number {
    return typeof performance !== "undefined" ? performance.now() : Date.now();
  }
}
