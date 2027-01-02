import { describe, expect, it } from "vitest";
import type { SessionSummaryDTO } from "@app-mecanografia/typing-engine";
import {
  computeBackoffDelayMs,
  HttpSyncAdapter
} from "../src/adapters/http-sync.js";

const SAMPLE_SUMMARY: SessionSummaryDTO = {
  sessionId: "sess-sync-001",
  capsuleId: "11111111-1111-4111-8111-111111111101",
  status: "COMPLETED",
  grossWpm: 52.0,
  netWpm: 50.0,
  cpm: 260,
  accuracyPct: 98.0,
  avancePct: 100,
  correctedErrors: 1,
  uncorrectedErrors: 0,
  integrityScore: 0.96,
  isCertifiable: true,
  totalKeystrokes: 51,
  elapsedMs: 12000
};

describe("apps/web HttpSyncAdapter (T-30 — idempotency + exponential backoff + jitter)", () => {
  it("calcula exponential backoff con jitter acotado", () => {
    expect(computeBackoffDelayMs(0, 200, 4000, 0)).toBe(200);
    expect(computeBackoffDelayMs(0, 200, 4000, 1)).toBe(250);
    expect(computeBackoffDelayMs(2, 200, 4000, 0.5)).toBe(900);
    expect(computeBackoffDelayMs(10, 200, 4000, 0)).toBe(4000);
  });

  it("reintenta errores 503 transitorios con backoff y envía Idempotency-Key", async () => {
    const delays: number[] = [];
    const seenHeaders: string[] = [];
    let call = 0;

    const fakeFetch: typeof fetch = async (_input, init) => {
      call++;
      const headers = init?.headers as Record<string, string>;
      seenHeaders.push(headers["Idempotency-Key"] ?? "");
      if (call < 3) {
        return new Response(null, { status: 503 });
      }
      return new Response(JSON.stringify({ accepted: true, deduplicated: false }), {
        status: 202,
        headers: { "Content-Type": "application/json" }
      });
    };

    const adapter = new HttpSyncAdapter({
      baseUrl: "https://api.app-mecanografia.dev/",
      getAuthToken: () => "jwt-token-test",
      fetchImpl: fakeFetch,
      sleepImpl: async (ms) => {
        delays.push(ms);
      },
      randomImpl: () => 0.5,
      maxRetries: 3,
      baseDelayMs: 100
    });

    const result = await adapter.syncSession(SAMPLE_SUMMARY, "prof-1", "flow");
    expect(result.ok).toBe(true);
    expect(result.attempts).toBe(3);
    expect(result.status).toBe(202);
    expect(delays).toEqual([113, 225]);
    expect(seenHeaders).toEqual(["sess-sync-001", "sess-sync-001", "sess-sync-001"]);
  });

  it("no reintenta errores 400 de validación y respeta ausencia de token", async () => {
    let calls = 0;
    const adapter400 = new HttpSyncAdapter({
      baseUrl: "https://api.app-mecanografia.dev",
      getAuthToken: () => "jwt-token-test",
      fetchImpl: async () => {
        calls++;
        return new Response(null, { status: 400 });
      },
      sleepImpl: async () => {}
    });

    const res400 = await adapter400.syncSession(SAMPLE_SUMMARY, "prof-1", "flow");
    expect(res400.ok).toBe(false);
    expect(res400.attempts).toBe(1);
    expect(calls).toBe(1);

    const adapterNoAuth = new HttpSyncAdapter({
      baseUrl: "https://api.app-mecanografia.dev",
      getAuthToken: () => null
    });
    const resNoAuth = await adapterNoAuth.syncSession(SAMPLE_SUMMARY, "prof-1", "flow");
    expect(resNoAuth.ok).toBe(false);
    expect(resNoAuth.status).toBe(401);
  });

  it("BUG-023: invoca globalThis.fetch sin enlazar 'this' a la instancia (evita Illegal invocation en Chrome)", async () => {
    const originalFetch = globalThis.fetch;
    let invoked = false;
    globalThis.fetch = async function (this: unknown) {
      if (this !== globalThis && this !== undefined) {
        throw new TypeError("Failed to execute 'fetch' on 'Window': Illegal invocation");
      }
      invoked = true;
      return new Response(JSON.stringify({ accepted: true, deduplicated: false }), {
        status: 202,
        headers: { "Content-Type": "application/json" }
      });
    } as typeof fetch;

    try {
      const adapter = new HttpSyncAdapter({
        baseUrl: "",
        getAuthToken: () => "jwt-token-test"
      });
      const res = await adapter.syncSession(SAMPLE_SUMMARY, "prof-1", "flow");
      expect(invoked).toBe(true);
      expect(res.ok).toBe(true);
      expect(res.status).toBe(202);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
