/**
 * Pure Canvas-agnostic WordTris / CodeTris Arcade Engine with SRS & weak_key_profiles injection.
 *
 * @adr ADR-0002 (Canvas 2D 60 FPS Arcade Mode — Fase 3 T-45)
 * @nfr NFR-01 (< 16 ms input loop, zero DOM dependencies in core engine)
 */

export type ArcadeMode = "wordtris" | "codetris";
export type ArcadeStatus = "READY" | "PLAYING" | "PAUSED" | "GAMEOVER";

export interface FallingBlock {
  readonly id: number;
  readonly text: string;
  readonly typedCount: number;
  readonly xNorm: number; // 0.08 .. 0.84
  readonly yNorm: number; // 0.0 .. 1.0 (1.0 = floor danger line)
  readonly speedPerSec: number;
  readonly isWeakKeyInjected: boolean;
  readonly isSrsRetry: boolean;
  readonly bigramTag?: string | undefined;
}

export interface ArcadeParticle {
  readonly xNorm: number;
  readonly yNorm: number;
  readonly vx: number;
  readonly vy: number;
  readonly life: number; // 1.0 -> 0.0
  readonly color: string;
}

export interface ArcadeSnapshot {
  readonly mode: ArcadeMode;
  readonly status: ArcadeStatus;
  readonly score: number;
  readonly level: number;
  readonly lives: number;
  readonly maxLives: number;
  readonly combo: number;
  readonly maxCombo: number;
  readonly clearedCount: number;
  readonly accuracyPct: number;
  readonly wpm: number;
  readonly elapsedSec: number;
  readonly lockedBlockId: number | null;
  readonly blocks: readonly FallingBlock[];
  readonly particles: readonly ArcadeParticle[];
  readonly activeWeakBigrams: readonly string[];
}

export interface ArcadeKeyResult {
  readonly matched: boolean;
  readonly clearedBlock: FallingBlock | null;
  readonly pointsEarned: number;
}

const WORDTRIS_POOL: readonly string[] = [
  "ritmo", "teclado", "fluidez", "enfoque", "precisión", "maestría",
  "señal", "código", "práctica", "velocidad", "postura", "memoria",
  "acción", "sistema", "arquitectura", "calidad", "diseño", "español",
  "año", "niño", "sueño", "cañón", "pequeño", "mañana", "montaña",
  "que", "quien", "equipo", "esquema", "bloque", "parque", "chequeo",
  "fuerte", "fuente", "futuro", "fluir", "gráfico", "rápido", "métrica",
  "núcleo", "latencia", "nube", "datos", "seguridad", "firma", "medalla",
  "tiempo", "racha", "logro", "meta", "salto", "texto", "tecla", "dedo"
];

const CODETRIS_POOL: readonly string[] = [
  "const", "return", "async", "await", "export", "import", "struct",
  "interface", "nullptr", "std::vec", "fn()", "=>", "!==", "===",
  "SELECT", "UPDATE", "COMMIT", "JOIN", "WHERE", "LIMIT",
  "docker", "kubectl", "gcloud", "git", "npm", "pytest",
  "ed25519", "sha256", "jsonb", "oauth2", "pubsub", "wasm",
  "{\"ok\":1}", "[0..9]", "a->b", "x!=y", "i++", "k&&v", "(defun)",
  "map[k]", "err!=nil", "ctx.Done", "defer", "chan", "goroutine"
];

function extractBigramPair(raw: string): string {
  const cleaned = raw.trim().toLowerCase();
  if (cleaned.includes("->")) {
    const [a, b] = cleaned.split("->", 2);
    return `${a ?? ""}${b ?? ""}`;
  }
  return cleaned.replace(/\s+/g, "");
}

export class ArcadeEngine {
  private mode: ArcadeMode;
  private status: ArcadeStatus = "READY";
  private score = 0;
  private level = 1;
  private lives = 3;
  private readonly maxLives = 3;
  private combo = 0;
  private maxCombo = 0;
  private clearedCount = 0;
  private correctKeys = 0;
  private totalKeys = 0;
  private elapsedSec = 0;
  private spawnTimerSec = 0;
  private nextBlockId = 1;
  private lockedBlockId: number | null = null;
  private blocks: FallingBlock[] = [];
  private particles: ArcadeParticle[] = [];
  private srsQueue: string[] = [];
  private weakBigrams: string[];
  private readonly randomFn: () => number;

  constructor(
    mode: ArcadeMode = "wordtris",
    weakBigrams: readonly string[] = [],
    randomFn: () => number = Math.random
  ) {
    this.mode = mode;
    this.weakBigrams = weakBigrams.filter((b) => b.trim().length > 0).slice(0, 8);
    this.randomFn = randomFn;
  }

  public start(mode?: ArcadeMode, weakBigrams?: readonly string[]): ArcadeSnapshot {
    if (mode) this.mode = mode;
    if (weakBigrams) {
      this.weakBigrams = weakBigrams.filter((b) => b.trim().length > 0).slice(0, 8);
    }
    this.status = "PLAYING";
    this.score = 0;
    this.level = 1;
    this.lives = this.maxLives;
    this.combo = 0;
    this.maxCombo = 0;
    this.clearedCount = 0;
    this.correctKeys = 0;
    this.totalKeys = 0;
    this.elapsedSec = 0;
    this.spawnTimerSec = 0;
    this.nextBlockId = 1;
    this.lockedBlockId = null;
    this.blocks = [];
    this.particles = [];
    this.srsQueue = [];
    this.spawnBlock();
    return this.getSnapshot();
  }

  public togglePause(): ArcadeSnapshot {
    if (this.status === "PLAYING") this.status = "PAUSED";
    else if (this.status === "PAUSED") this.status = "PLAYING";
    return this.getSnapshot();
  }

  public setWeakBigrams(weakBigrams: readonly string[]): void {
    this.weakBigrams = weakBigrams.filter((b) => b.trim().length > 0).slice(0, 8);
  }

  public spawnBlock(): FallingBlock {
    const pool = this.mode === "wordtris" ? WORDTRIS_POOL : CODETRIS_POOL;
    let text = "";
    let isSrsRetry = false;
    let isWeakKeyInjected = false;
    let bigramTag: string | undefined;

    // 1. SRS priority: re-inject missed/hard words so user masters them
    if (this.srsQueue.length > 0) {
      text = this.srsQueue.shift()!;
      isSrsRetry = true;
    } else if (this.weakBigrams.length > 0 && this.randomFn() < 0.55) {
      // 2. Adaptive weak_key_profiles injection (from analytics-py T-39)
      const chosenBigram =
        this.weakBigrams[Math.floor(this.randomFn() * this.weakBigrams.length)]!;
      const pair = extractBigramPair(chosenBigram);
      const chars = [...pair];
      const matches = pool.filter((w) => {
        const lower = w.toLowerCase();
        return (pair.length >= 2 && lower.includes(pair)) || chars.some((c) => c && lower.includes(c));
      });
      if (matches.length > 0) {
        text = matches[Math.floor(this.randomFn() * matches.length)]!;
        isWeakKeyInjected = true;
        bigramTag = chosenBigram;
      }
    }

    if (!text) {
      text = pool[Math.floor(this.randomFn() * pool.length)]!;
    }

    const baseSpeed = 0.085 + (this.level - 1) * 0.016;
    const speedVariance = (this.randomFn() - 0.5) * 0.015;
    const xNorm = 0.12 + this.randomFn() * 0.68;

    const block: FallingBlock = {
      id: this.nextBlockId++,
      text: text.normalize("NFC"),
      typedCount: 0,
      xNorm,
      yNorm: 0.04,
      speedPerSec: Math.max(0.06, baseSpeed + speedVariance),
      isWeakKeyInjected,
      isSrsRetry,
      bigramTag
    };
    this.blocks.push(block);
    return block;
  }

  public step(dtSec: number): ArcadeSnapshot {
    if (this.status !== "PLAYING" || dtSec <= 0) return this.getSnapshot();
    const clampedDt = Math.min(dtSec, 0.1);
    this.elapsedSec += clampedDt;
    this.spawnTimerSec += clampedDt;

    const spawnInterval = Math.max(1.15, 2.55 - (this.level - 1) * 0.18);
    if (this.blocks.length === 0 || (this.spawnTimerSec >= spawnInterval && this.blocks.length < 7)) {
      this.spawnTimerSec = 0;
      this.spawnBlock();
    }

    const surviving: FallingBlock[] = [];
    for (const b of this.blocks) {
      const nextY = b.yNorm + b.speedPerSec * clampedDt;
      if (nextY >= 1.0) {
        // Missed block -> lose life, reset combo, enqueue in SRS for retry
        this.lives = Math.max(0, this.lives - 1);
        this.combo = 0;
        if (this.lockedBlockId === b.id) this.lockedBlockId = null;
        if (!this.srsQueue.includes(b.text)) {
          this.srsQueue.push(b.text);
        }
        this.emitBurst(b.xNorm, 0.96, "#ef4444");
      } else {
        surviving.push({ ...b, yNorm: nextY });
      }
    }
    this.blocks = surviving;

    // Update particles
    this.particles = this.particles
      .map((p) => ({
        ...p,
        xNorm: p.xNorm + p.vx * clampedDt,
        yNorm: p.yNorm + p.vy * clampedDt,
        life: p.life - clampedDt * 2.4
      }))
      .filter((p) => p.life > 0);

    if (this.lives <= 0) {
      this.status = "GAMEOVER";
    }

    return this.getSnapshot();
  }

  public handleChar(rawChar: string): ArcadeKeyResult {
    if (this.status !== "PLAYING" || !rawChar) {
      return { matched: false, clearedBlock: null, pointsEarned: 0 };
    }
    const ch = rawChar.normalize("NFC");
    this.totalKeys++;

    let targetIdx =
      this.lockedBlockId !== null
        ? this.blocks.findIndex((b) => b.id === this.lockedBlockId)
        : -1;

    if (targetIdx === -1) {
      // Lock onto the lowest (most urgent) block whose first grapheme matches ch
      let bestIdx = -1;
      let bestY = -1;
      for (let i = 0; i < this.blocks.length; i++) {
        const b = this.blocks[i]!;
        const chars = [...b.text];
        if (chars[0] === ch && b.yNorm > bestY) {
          bestY = b.yNorm;
          bestIdx = i;
        }
      }
      if (bestIdx === -1) {
        this.combo = 0;
        return { matched: false, clearedBlock: null, pointsEarned: 0 };
      }
      targetIdx = bestIdx;
      this.lockedBlockId = this.blocks[targetIdx]!.id;
    }

    const target = this.blocks[targetIdx]!;
    const chars = [...target.text];
    if (chars[target.typedCount] !== ch) {
      this.combo = 0;
      if (!this.srsQueue.includes(target.text)) {
        this.srsQueue.push(target.text);
      }
      return { matched: false, clearedBlock: null, pointsEarned: 0 };
    }

    this.correctKeys++;
    const nextTyped = target.typedCount + 1;
    if (nextTyped >= chars.length) {
      // Block cleared!
      this.blocks.splice(targetIdx, 1);
      this.lockedBlockId = null;
      this.clearedCount++;
      this.combo++;
      if (this.combo > this.maxCombo) this.maxCombo = this.combo;
      this.level = 1 + Math.floor(this.clearedCount / 8);

      const bonus = target.isWeakKeyInjected ? 1.5 : target.isSrsRetry ? 1.3 : 1.0;
      const multiplier = Math.min(4, 1 + Math.floor(this.combo / 5) * 0.5);
      const points = Math.round(chars.length * 10 * bonus * multiplier);
      this.score += points;
      this.emitBurst(target.xNorm, target.yNorm, target.isWeakKeyInjected ? "#f59e0b" : "#22c55e");
      return { matched: true, clearedBlock: target, pointsEarned: points };
    }

    this.blocks[targetIdx] = { ...target, typedCount: nextTyped };
    return { matched: true, clearedBlock: null, pointsEarned: 0 };
  }

  public getSnapshot(): ArcadeSnapshot {
    const accuracyPct =
      this.totalKeys > 0
        ? Math.round((this.correctKeys / this.totalKeys) * 1000) / 10
        : 100;
    const elapsedMin = this.elapsedSec / 60;
    const wpm =
      elapsedMin > 0.02
        ? Math.round(((this.correctKeys / 5) / elapsedMin) * 10) / 10
        : 0;

    return {
      mode: this.mode,
      status: this.status,
      score: this.score,
      level: this.level,
      lives: this.lives,
      maxLives: this.maxLives,
      combo: this.combo,
      maxCombo: this.maxCombo,
      clearedCount: this.clearedCount,
      accuracyPct,
      wpm,
      elapsedSec: Math.round(this.elapsedSec * 10) / 10,
      lockedBlockId: this.lockedBlockId,
      blocks: this.blocks,
      particles: this.particles,
      activeWeakBigrams: this.weakBigrams
    };
  }

  private emitBurst(xNorm: number, yNorm: number, color: string): void {
    for (let i = 0; i < 8; i++) {
      const angle = (Math.PI * 2 * i) / 8;
      const speed = 0.18 + this.randomFn() * 0.14;
      this.particles.push({
        xNorm,
        yNorm,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1.0,
        color
      });
    }
  }
}
