/**
 * @adr ADR-0004
 * @contract docs/arquitectura/diagramas/core-hexagonal-c4.md
 * @nfr NFR-05 (100% persistencia offline-first / Guest Mode en IndexedDB)
 */

import type {
  KeyboardProfile,
  KeystrokeEvent,
  SessionSummaryDTO,
  TelemetrySinkPort
} from "@app-mecanografia/typing-engine";

const DB_NAME = "app_mecanografia_local";
const DB_VERSION = 1;
const STORE_SESSIONS = "guest_sessions";
const STORE_META = "guest_meta";

export interface StoredGuestSession {
  readonly summary: SessionSummaryDTO;
  readonly savedAtIso: string;
  readonly synced: boolean;
  readonly slowKeys: ReadonlyArray<{ readonly code: string; readonly avgIkiMs: number }>;
  readonly errorChars?: ReadonlyArray<{ readonly char: string; readonly count: number }>;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_SESSIONS)) {
        db.createObjectStore(STORE_SESSIONS, { keyPath: "summary.sessionId" });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function computeSlowestKeys(
  batch: readonly KeystrokeEvent[],
  limit = 5
): Array<{ code: string; avgIkiMs: number }> {
  const sums = new Map<string, { total: number; count: number }>();
  for (const evt of batch) {
    if (evt.isCorrection || evt.ikiMs <= 0) continue;
    const prev = sums.get(evt.physicalCode) ?? { total: 0, count: 0 };
    sums.set(evt.physicalCode, {
      total: prev.total + evt.ikiMs,
      count: prev.count + 1
    });
  }
  return [...sums.entries()]
    .map(([code, stat]) => ({
      code,
      avgIkiMs: Number((stat.total / stat.count).toFixed(1))
    }))
    .sort((a, b) => b.avgIkiMs - a.avgIkiMs)
    .slice(0, limit);
}

export function computeErrorChars(
  batch: readonly KeystrokeEvent[],
  limit = 6
): Array<{ char: string; count: number }> {
  const counts = new Map<string, number>();
  for (const evt of batch) {
    if (evt.isCorrection || evt.isCorrect) continue;
    const ch = evt.expectedChar;
    if (!ch) continue;
    counts.set(ch, (counts.get(ch) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([char, count]) => ({ char, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

export class IndexedDbStorageAdapter implements TelemetrySinkPort {
  private readonly onSessionSaved: ((session: StoredGuestSession) => void) | undefined;

  constructor(onSessionSaved?: (session: StoredGuestSession) => void) {
    this.onSessionSaved = onSessionSaved;
  }

  public recordKeystroke(_event: KeystrokeEvent): void {
    // O(1) — el buffer de pulsaciones vive en memoria del engine para mantener < 16 ms
  }

  public enqueueSessionSync(
    summary: SessionSummaryDTO,
    batch: readonly KeystrokeEvent[]
  ): void {
    const record: StoredGuestSession = {
      summary,
      savedAtIso: new Date().toISOString(),
      synced: false,
      slowKeys: computeSlowestKeys(batch),
      errorChars: computeErrorChars(batch)
    };
    this.onSessionSaved?.(record);

    if (typeof indexedDB === "undefined") return;
    void openDb()
      .then((db) => {
        const tx = db.transaction(STORE_SESSIONS, "readwrite");
        tx.objectStore(STORE_SESSIONS).put(record);
      })
      .catch(() => {
        // Silencioso en modos privados sin IndexedDB
      });
  }

  public async loadRecentSessions(limit = 10): Promise<StoredGuestSession[]> {
    if (typeof indexedDB === "undefined") return [];
    try {
      const db = await openDb();
      return await new Promise<StoredGuestSession[]>((resolve, reject) => {
        const tx = db.transaction(STORE_SESSIONS, "readonly");
        const req = tx.objectStore(STORE_SESSIONS).getAll();
        req.onsuccess = () => {
          const all = (req.result as StoredGuestSession[]).sort((a, b) =>
            b.savedAtIso.localeCompare(a.savedAtIso)
          );
          resolve(all.slice(0, limit));
        };
        req.onerror = () => reject(req.error);
      });
    } catch {
      return [];
    }
  }

  public async saveKeyboardProfile(profile: KeyboardProfile): Promise<void> {
    if (typeof indexedDB === "undefined") return;
    try {
      const db = await openDb();
      const tx = db.transaction(STORE_META, "readwrite");
      tx.objectStore(STORE_META).put({ key: "keyboard_profile", value: profile });
    } catch {
      // ignore
    }
  }

  public async clearLocalSessions(): Promise<void> {
    if (typeof indexedDB === "undefined") return;
    try {
      const db = await openDb();
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_SESSIONS, "readwrite");
        const req = tx.objectStore(STORE_SESSIONS).clear();
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });
    } catch {
      // ignore
    }
  }
}
