/**
 * Pure Canvas-agnostic WordTris / CodeTris Arcade Engine with:
 * - Adaptive User Skill Tier (Tier 1..5) derived from real user WPM, sessions & completed tracks
 * - Tier-filtered vocabulary + combinatorial bigram drill generator
 * - SRS (Spaced Repetition) queue & weak_key_profiles injection
 *
 * @adr ADR-0002 (Canvas 2D 60 FPS Arcade Mode — Fase 3 T-45 / T-45.1)
 * @nfr NFR-01 (< 16 ms input loop, zero DOM dependencies in core engine)
 */

export type ArcadeMode = "wordtris" | "codetris";
export type ArcadeRuleMode = "survival" | "timed60";
export type ArcadeStatus = "READY" | "PLAYING" | "PAUSED" | "GAMEOVER";
export type ArcadeTier = 1 | 2 | 3 | 4 | 5;

export interface UserArcadeProgressInput {
  readonly avgNetWpm: number;
  readonly totalSessions: number;
  readonly completedTrackCount?: number;
  readonly hasCodeOrAiProgress?: boolean;
}

export interface ArcadeTierSpec {
  readonly tier: ArcadeTier;
  readonly label: string;
  readonly description: string;
  readonly baseSpeed: number;
  readonly spawnIntervalSec: number;
  readonly maxConcurrentBlocks: number;
}

export const ARCADE_TIER_SPECS: Readonly<Record<ArcadeTier, ArcadeTierSpec>> = {
  1: {
    tier: 1,
    label: "Tier 1 · Fila Guía",
    description: "Letras ASDF·JKLÑ, palabras cortas y combinaciones base",
    baseSpeed: 0.06,
    spawnIntervalSec: 2.8,
    maxConcurrentBlocks: 4
  },
  2: {
    tier: 2,
    label: "Tier 2 · Alcance Medio",
    description: "Palabras cortas/medias de todas las filas sin símbolos complejos",
    baseSpeed: 0.078,
    spawnIntervalSec: 2.4,
    maxConcurrentBlocks: 5
  },
  3: {
    tier: 3,
    label: "Tier 3 · Fluidez Unicode",
    description: "Palabras con tildes, ñ y combinaciones de bigramas débiles IKI",
    baseSpeed: 0.095,
    spawnIntervalSec: 2.1,
    maxConcurrentBlocks: 6
  },
  4: {
    tier: 4,
    label: "Tier 4 · Developer",
    description: "Términos técnicos, operadores y sintaxis de código",
    baseSpeed: 0.112,
    spawnIntervalSec: 1.85,
    maxConcurrentBlocks: 6
  },
  5: {
    tier: 5,
    label: "Tier 5 · Pro / AI-Era",
    description: "Símbolos compuestos JSON/CLI/Lisp y cadencia avanzada",
    baseSpeed: 0.13,
    spawnIntervalSec: 1.55,
    maxConcurrentBlocks: 7
  }
};

/**
 * Pure adaptive level calculator from user progress (PostgreSQL dashboard or local IndexedDB).
 */
export function computeUserArcadeTier(progress: UserArcadeProgressInput): ArcadeTier {
  const wpm = Math.max(0, progress.avgNetWpm || 0);
  const sessions = Math.max(0, progress.totalSessions || 0);

  if (sessions <= 1 && wpm < 25) return 1;
  if (wpm >= 75 || (wpm >= 65 && Boolean(progress.hasCodeOrAiProgress))) return 5;
  if (wpm >= 55 || (wpm >= 45 && Boolean(progress.hasCodeOrAiProgress))) return 4;
  if (wpm >= 40 || (sessions >= 6 && wpm >= 32)) return 3;
  if (wpm >= 25 || sessions >= 3) return 2;
  return 1;
}

export interface FallingBlock {
  readonly id: number;
  readonly text: string;
  readonly typedCount: number;
  readonly xNorm: number; // 0.08 .. 0.84
  readonly yNorm: number; // 0.0 .. 1.0 (1.0 = floor danger line)
  readonly speedPerSec: number;
  readonly isWeakKeyInjected: boolean;
  readonly isSrsRetry: boolean;
  readonly isCombinatorial?: boolean | undefined;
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
  readonly ruleMode: ArcadeRuleMode;
  readonly status: ArcadeStatus;
  readonly tier: ArcadeTier;
  readonly tierLabel: string;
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
  readonly timeRemainingSec: number | null;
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

// Tier-stratified WordTris vocabularies (cumulative from Tier 1 up to active Tier)
const WORDTRIS_BY_TIER: Readonly<Record<ArcadeTier, readonly string[]>> = {
  1: [
    "asdf", "jklñ", "fala", "sala", "dada", "laja", "kafa", "salsa",
    "falda", "faja", "lasa", "daka", "jafa", "alfa", "saka", "laña"
  ],
  2: [
    "ritmo", "teclado", "enfoque", "logro", "meta", "dedo", "salto",
    "texto", "tecla", "nube", "datos", "firma", "racha", "tiempo",
    "postura", "memoria", "sistema", "calidad", "fluidez", "equipo"
  ],
  3: [
    "precisión", "maestría", "señal", "código", "práctica", "acción",
    "diseño", "español", "año", "niño", "sueño", "cañón", "pequeño",
    "mañana", "montaña", "rápido", "métrica", "núcleo", "gráfico", "chequeo"
  ],
  4: [
    "arquitectura", "latencia", "seguridad", "velocidad", "medalla",
    "certificado", "integridad", "protocolo", "repositorio", "algoritmo",
    "concurrencia", "idempotencia", "persistencia", "telemetría"
  ],
  5: [
    "criptografía", "verificación", "observabilidad", "escalabilidad",
    "normalización", "sincronización", "desacoplamiento", "autenticación"
  ]
};

// Tier-stratified CodeTris tokens
const CODETRIS_BY_TIER: Readonly<Record<ArcadeTier, readonly string[]>> = {
  1: [
    "if", "in", "fn", "go", "ls", "cd", "id", "ok", "js", "ts", "db", "io",
    "let", "var", "for", "int", "git", "npm", "sql", "api"
  ],
  2: [
    "const", "return", "async", "await", "export", "import", "struct",
    "defer", "chan", "docker", "pytest", "gcloud", "SELECT", "UPDATE", "COMMIT"
  ],
  3: [
    "interface", "nullptr", "fn()", "=>", "!==", "===", "JOIN", "WHERE",
    "LIMIT", "ed25519", "sha256", "jsonb", "oauth2", "pubsub", "wasm"
  ],
  4: [
    "std::vec", "a->b", "x!=y", "i++", "k&&v", "map[k]", "err!=nil",
    "ctx.Done", "kubectl", "goroutine", "[]byte", "fmt.Err"
  ],
  5: [
    "{\"ok\":1}", "[0..9]", "(defun)", "(lambda)", "0xFF", "a|b&c",
    "T=>Promise", "std::move", "SELECT *", "ON CONFLICT"
  ]
};

function extractBigramPair(raw: string): string {
  const cleaned = raw.trim().toLowerCase();
  if (cleaned.includes("->")) {
    const [a, b] = cleaned.split("->", 2);
    return `${a ?? ""}${b ?? ""}`;
  }
  return cleaned.replace(/\s+/g, "");
}

/**
 * Generates a short combinatorial drill token (e.g. "fñ" -> "fñf" or "afñ")
 * tailored to the user's weak bigram when no pool word matches directly.
 */
export function buildCombinatorialDrill(
  bigramRaw: string,
  tier: ArcadeTier,
  randomFn: () => number = Math.random
): string {
  const pair = extractBigramPair(bigramRaw);
  const chars = [...pair].filter((c) => c.trim().length > 0);
  if (chars.length === 0) return "asdf";
  const a = chars[0]!;
  const b = chars[1] ?? a;
  const homeAnchors = ["a", "s", "d", "f", "j", "k", "l"];
  const anchor = homeAnchors[Math.floor(randomFn() * homeAnchors.length)] ?? "a";

  if (tier <= 1) return `${a}${b}${a}`;
  if (tier === 2) return `${a}${b}${a}${b}`;
  return `${anchor}${a}${b}${a}${b}`;
}

export class ArcadeEngine {
  private mode: ArcadeMode;
  private ruleMode: ArcadeRuleMode = "survival";
  private tier: ArcadeTier;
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
    randomFn: () => number = Math.random,
    tier: ArcadeTier = 2
  ) {
    this.mode = mode;
    this.tier = tier;
    this.weakBigrams = weakBigrams.filter((b) => b.trim().length > 0).slice(0, 8);
    this.randomFn = randomFn;
  }

  public start(
    mode?: ArcadeMode,
    weakBigrams?: readonly string[],
    tier?: ArcadeTier,
    ruleMode?: ArcadeRuleMode
  ): ArcadeSnapshot {
    if (mode) this.mode = mode;
    if (tier) this.tier = tier;
    if (ruleMode) this.ruleMode = ruleMode;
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

  public getPoolForTier(): readonly string[] {
    const table = this.mode === "wordtris" ? WORDTRIS_BY_TIER : CODETRIS_BY_TIER;
    // Focus primarily on active tier + 1 tier below for smooth progression
    const current = table[this.tier];
    if (this.tier === 1) return current;
    const prev = table[(this.tier - 1) as ArcadeTier];
    return [...current, ...current, ...prev];
  }

  public spawnBlock(): FallingBlock {
    const pool = this.getPoolForTier();
    const spec = ARCADE_TIER_SPECS[this.tier];
    let text = "";
    let isSrsRetry = false;
    let isWeakKeyInjected = false;
    let isCombinatorial = false;
    let bigramTag: string | undefined;

    // 1. SRS priority: re-inject missed/hard words so user masters them
    if (this.srsQueue.length > 0) {
      text = this.srsQueue.shift()!;
      isSrsRetry = true;
    } else if (this.weakBigrams.length > 0 && this.randomFn() < 0.55) {
      // 2. Adaptive weak_key_profiles injection filtered by user's Tier
      const chosenBigram =
        this.weakBigrams[Math.floor(this.randomFn() * this.weakBigrams.length)]!;
      const pair = extractBigramPair(chosenBigram);
      const chars = [...pair];
      const exactMatches = pool.filter((w) => pair.length >= 2 && w.toLowerCase().includes(pair));
      const charMatches =
        exactMatches.length > 0
          ? exactMatches
          : pool.filter((w) => chars.some((c) => c && w.toLowerCase().includes(c)));

      if (charMatches.length > 0) {
        text = charMatches[Math.floor(this.randomFn() * charMatches.length)]!;
        isWeakKeyInjected = true;
        bigramTag = chosenBigram;
      } else {
        // Combinatorial fallback: synthesize a short drill for the exact weak bigram
        text = buildCombinatorialDrill(chosenBigram, this.tier, this.randomFn);
        isWeakKeyInjected = true;
        isCombinatorial = true;
        bigramTag = chosenBigram;
      }
    }

    if (!text) {
      text = pool[Math.floor(this.randomFn() * pool.length)]!;
    }

    const baseSpeed = spec.baseSpeed + (this.level - 1) * 0.014;
    const speedVariance = (this.randomFn() - 0.5) * 0.012;
    const xNorm = 0.12 + this.randomFn() * 0.68;

    const block: FallingBlock = {
      id: this.nextBlockId++,
      text: text.normalize("NFC"),
      typedCount: 0,
      xNorm,
      yNorm: 0.04,
      speedPerSec: Math.max(0.05, baseSpeed + speedVariance),
      isWeakKeyInjected,
      isSrsRetry,
      isCombinatorial,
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

    const spec = ARCADE_TIER_SPECS[this.tier];
    const spawnInterval = Math.max(1.05, spec.spawnIntervalSec - (this.level - 1) * 0.15);
    if (
      this.blocks.length === 0 ||
      (this.spawnTimerSec >= spawnInterval && this.blocks.length < spec.maxConcurrentBlocks)
    ) {
      this.spawnTimerSec = 0;
      this.spawnBlock();
    }

    const surviving: FallingBlock[] = [];
    for (const b of this.blocks) {
      const nextY = b.yNorm + b.speedPerSec * clampedDt;
      if (nextY >= 1.0) {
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
    if (this.ruleMode === "timed60" && this.elapsedSec >= 60) {
      this.elapsedSec = 60;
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

    const timeRemainingSec =
      this.ruleMode === "timed60"
        ? Math.max(0, Math.round((60 - this.elapsedSec) * 10) / 10)
        : null;

    return {
      mode: this.mode,
      ruleMode: this.ruleMode,
      status: this.status,
      tier: this.tier,
      tierLabel: ARCADE_TIER_SPECS[this.tier].label,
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
      timeRemainingSec,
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
