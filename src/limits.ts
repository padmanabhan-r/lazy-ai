import { num } from "./env";

/**
 * Every text costs money twice (the carrier and the model), so each sender gets a few texts a minute and a cap a
 * day, and the whole server has a daily cap on model calls.
 */

export interface Window {
  ms: number;
  max: number;
}

export type Verdict = { ok: true } | { ok: false; retryMs: number; /** The first refusal in this spell: say so once, then stay quiet. */ tell: boolean };

export class RateLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly told = new Map<string, number>();
  private readonly longest: number;

  constructor(
    readonly windows: Window[],
    private readonly now: () => number = Date.now,
    private readonly maxKeys = 20_000,
  ) {
    this.longest = Math.max(...windows.map((w) => w.ms));
  }

  /** Whether one more hit would be let through, without counting it. */
  allows(key: string): boolean {
    const now = this.now();
    const times = this.hits.get(key) ?? [];
    return this.windows.every((w) => times.filter((t) => now - t < w.ms).length < w.max);
  }

  hit(key: string): Verdict {
    const now = this.now();
    const times = (this.hits.get(key) ?? []).filter((t) => now - t < this.longest);
    for (const w of this.windows) {
      const inWindow = times.filter((t) => now - t < w.ms);
      if (inWindow.length >= w.max) {
        const retryMs = w.ms - (now - inWindow[0]!);
        const last = this.told.get(key);
        const tell = last === undefined || now - last >= retryMs;
        if (tell) this.told.set(key, now);
        this.hits.set(key, times);
        return { ok: false, retryMs, tell };
      }
    }
    times.push(now);
    this.hits.delete(key);
    this.hits.set(key, times);
    this.told.delete(key);
    while (this.hits.size > this.maxKeys) {
      const oldest = this.hits.keys().next().value;
      if (oldest === undefined) break;
      this.hits.delete(oldest);
    }
    return { ok: true };
  }
}

/** Per sender: 12 texts a minute (form answers and quiz taps come quickly), 40 an hour, 150 a day, unless set in the environment. */
export function senderLimiter(env: NodeJS.ProcessEnv = process.env, now?: () => number): RateLimiter {
  return new RateLimiter(
    [
      { ms: 60_000, max: num(env.LIMIT_PER_MINUTE, 12) },
      { ms: 3_600_000, max: num(env.LIMIT_PER_HOUR, 40) },
      { ms: 86_400_000, max: num(env.LIMIT_PER_DAY, 150) },
    ],
    now,
  );
}

/** A cap on model calls for the whole server, reset each UTC day. */
export class DailyBudget {
  private day = "";
  used = 0;

  constructor(
    readonly max: number,
    private readonly now: () => number = Date.now,
  ) {}

  take(): boolean {
    const day = new Date(this.now()).toISOString().slice(0, 10);
    if (day !== this.day) {
      this.day = day;
      this.used = 0;
    }
    if (this.used >= this.max) return false;
    this.used++;
    return true;
  }
}

export function waitWords(ms: number): string {
  const min = Math.ceil(ms / 60_000);
  if (min <= 1) return "a minute";
  if (min < 60) return `${min} minutes`;
  const h = Math.ceil(min / 60);
  return h === 1 ? "an hour" : `${h} hours`;
}
