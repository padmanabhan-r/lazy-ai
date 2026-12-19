/**
 * One conversation per sender, kept in memory: the last few turns for the model, the screen on their phone now,
 * and a form they are halfway through. Capped in number and forgotten after a quiet spell.
 */
import type { Interaction } from "./library";
import type { FormState } from "./form";
import type { ScreenBlock } from "./screen";

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface Session {
  key: string;
  createdAt: number;
  seenAt: number;
  history: ChatTurn[];
  /** The screen on their phone now, and what it can take as a reply. */
  screen?: { source: string; interaction: Interaction; blocks?: ScreenBlock[] };
  form?: FormState;
  /** Where the last answer was asked from, so it can be tried again. */
  last?: { turn: import("./brain").Turn; history: ChatTurn[]; screen?: Session["screen"]; form?: FormState };
  /** Scratch space for whatever writes the screens (the replay keeps its place here). */
  memo: Record<string, unknown>;
  /** The language the person reads, when their channel said. */
  locale?: string;
  /** Their phone's time zone, kept like the language. */
  timeZone?: string;
  /** A model answer is being written: a second text waits for it. */
  busy: boolean;
}

export interface SessionOptions {
  max?: number;
  ttlMs?: number;
  /** Turns of history (one turn is a text in and a screen out) kept for the model. */
  keepTurns?: number;
  /** How long a STOP holds. */
  stopMs?: number;
  now?: () => number;
}

export class SessionStore {
  private readonly sessions = new Map<string, Session>();
  /** Senders who texted STOP, and when: kept far longer than a conversation, and only lifted by START. */
  private readonly stoppedAt = new Map<string, number>();
  readonly stopMs: number;
  readonly max: number;
  readonly ttlMs: number;
  readonly keepTurns: number;
  private readonly now: () => number;

  constructor(opts: SessionOptions = {}) {
    this.max = opts.max ?? 5_000;
    this.ttlMs = opts.ttlMs ?? 6 * 3_600_000;
    this.keepTurns = opts.keepTurns ?? 6;
    this.now = opts.now ?? Date.now;
    this.stopMs = opts.stopMs ?? 30 * 86_400_000;
  }

  stop(key: string): void {
    this.sessions.delete(key);
    this.stoppedAt.delete(key);
    this.stoppedAt.set(key, this.now());
    while (this.stoppedAt.size > this.max * 4) {
      const oldest = this.stoppedAt.keys().next().value;
      if (oldest === undefined) break;
      this.stoppedAt.delete(oldest);
    }
  }

  resume(key: string): void {
    this.stoppedAt.delete(key);
  }

  isStopped(key: string): boolean {
    const at = this.stoppedAt.get(key);
    if (at === undefined) return false;
    if (this.now() - at > this.stopMs) {
      this.stoppedAt.delete(key);
      return false;
    }
    return true;
  }

  get size(): number {
    return this.sessions.size;
  }

  has(key: string): boolean {
    const s = this.sessions.get(key);
    return !!s && this.now() - s.seenAt <= this.ttlMs;
  }

  /** The sender's conversation, or a fresh one when there is none or it has gone quiet too long. */
  get(key: string): Session {
    const now = this.now();
    let s = this.sessions.get(key);
    if (s && now - s.seenAt > this.ttlMs) s = undefined;
    if (!s) s = { key, createdAt: now, seenAt: now, history: [], memo: {}, busy: false };
    // Re-inserting keeps the Map in least-recently-used order.
    this.sessions.delete(key);
    s.seenAt = now;
    this.sessions.set(key, s);
    this.prune();
    return s;
  }

  /** Forgets the conversation, but not the language the person chose or where they are. */
  reset(key: string): Session {
    const { locale, timeZone } = this.sessions.get(key) ?? {};
    this.sessions.delete(key);
    const fresh = this.get(key);
    if (locale) fresh.locale = locale;
    if (timeZone) fresh.timeZone = timeZone;
    return fresh;
  }

  remember(s: Session, user: string, assistant: string): void {
    s.history.push({ role: "user", content: user }, { role: "assistant", content: assistant });
    const keep = this.keepTurns * 2;
    if (s.history.length > keep) s.history.splice(0, s.history.length - keep);
  }

  private prune(): void {
    while (this.sessions.size > this.max) {
      const oldest = this.sessions.keys().next().value;
      if (oldest === undefined) break;
      this.sessions.delete(oldest);
    }
  }
}
