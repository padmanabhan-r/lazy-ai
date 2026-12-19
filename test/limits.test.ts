import { describe, expect, it } from "vitest";
import { DailyBudget, RateLimiter, senderLimiter, waitWords } from "../src/limits";
import { num } from "../src/env";
import { SessionStore } from "../src/session";
import { clock } from "./helpers";

describe("RateLimiter", () => {
  it("lets a sender through up to the cap, then says so once and stays quiet", () => {
    const c = clock();
    const rl = new RateLimiter([{ ms: 60_000, max: 3 }], c.now);
    expect([rl.hit("a"), rl.hit("a"), rl.hit("a")].every((v) => v.ok)).toBe(true);
    const first = rl.hit("a");
    expect(first).toEqual({ ok: false, retryMs: 60_000, tell: true });
    expect(rl.hit("a")).toMatchObject({ ok: false, tell: false });
    expect(rl.hit("b").ok).toBe(true);
    c.advance(60_001);
    expect(rl.hit("a").ok).toBe(true);
  });

  it("applies the longest window too", () => {
    const c = clock();
    const rl = new RateLimiter([{ ms: 60_000, max: 5 }, { ms: 3_600_000, max: 6 }], c.now);
    for (let i = 0; i < 5; i++) expect(rl.hit("a").ok).toBe(true);
    c.advance(61_000);
    expect(rl.hit("a").ok).toBe(true);
    const v = rl.hit("a");
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.retryMs).toBeGreaterThan(3_000_000);
  });

  it("forgets the oldest senders past its cap", () => {
    const rl = new RateLimiter([{ ms: 60_000, max: 1 }], Date.now, 2);
    rl.hit("a");
    rl.hit("b");
    rl.hit("c");
    expect(rl.hit("a").ok).toBe(true);
  });

  it("words a wait", () => {
    expect(waitWords(30_000)).toBe("a minute");
    expect(waitWords(5 * 60_000)).toBe("5 minutes");
    expect(waitWords(3_600_000)).toBe("an hour");
    expect(waitWords(5 * 3_600_000)).toBe("5 hours");
  });
});

describe("DailyBudget", () => {
  it("caps model calls a day and starts again the next day", () => {
    const c = clock();
    const b = new DailyBudget(2, c.now);
    expect([b.take(), b.take(), b.take()]).toEqual([true, true, false]);
    c.advance(24 * 3_600_000);
    expect(b.take()).toBe(true);
  });
});

describe("SessionStore", () => {
  it("keeps one conversation per sender and forgets it after a quiet spell", () => {
    const c = clock();
    const store = new SessionStore({ ttlMs: 1000, now: c.now });
    const s = store.get("+1");
    s.memo.x = 1;
    expect(store.get("+1").memo.x).toBe(1);
    c.advance(1001);
    expect(store.get("+1").memo.x).toBeUndefined();
  });

  it("drops the least recently used past its cap", () => {
    const store = new SessionStore({ max: 2 });
    store.get("a").memo.k = "a";
    store.get("b");
    store.get("a");
    store.get("c");
    expect(store.size).toBe(2);
    expect(store.has("a")).toBe(true);
    expect(store.has("b")).toBe(false);
  });

  it("keeps only the last few turns", () => {
    const store = new SessionStore({ keepTurns: 2 });
    const s = store.get("a");
    for (let i = 0; i < 5; i++) store.remember(s, `u${i}`, `a${i}`);
    expect(s.history.map((h) => h.content)).toEqual(["u3", "a3", "u4", "a4"]);
  });
});

describe("settings from the environment", () => {
  it("a blank LIMIT_PER_MINUTE falls back to 12", () => {
    const rl = senderLimiter({ LIMIT_PER_MINUTE: "" }, clock().now);
    for (let i = 0; i < 12; i++) expect(rl.hit("a").ok).toBe(true);
    expect(rl.hit("a").ok).toBe(false);
  });

  it("num falls back when a value is empty, missing or not a number", () => {
    expect(num("", 5)).toBe(5);
    expect(num(undefined, 5)).toBe(5);
    expect(num("abc", 5)).toBe(5);
    expect(num(" 7 ", 5)).toBe(7);
    expect(num("0", 5)).toBe(0);
  });
});
