import { describe, expect, it } from "vitest";
import { Engine } from "../src/engine";
import { RateLimiter } from "../src/limits";
import { render } from "../src/render";
import { fill, OFF_PATH_NOTE, ReplayBrain } from "../src/replay";
import { SAMPLE_TAPE } from "../src/tape";

const sample = () => new Engine({ brain: new ReplayBrain(), limiter: new RateLimiter([{ ms: 60_000, max: 1000 }]) });
const web = (text: string, from = "web:sample:test") => ({ channel: "web" as const, from, text });

describe("the sample tape", () => {
  const vars = { total: 120, people: 3, tip: 10, score: 2, verdict: 'He said "hi"' };

  it("has every screen render cleanly through the real renderer", () => {
    for (const [id, screen] of Object.entries(SAMPLE_TAPE.screens)) {
      const r = render(fill(screen.lang, vars), "sms");
      expect(r.errors, id).toEqual([]);
      expect(r.drawn, id).toBe(true);
      for (const m of r.messages) expect(m.length, id).toBeLessThanOrEqual(459);
    }
  });

  it("only leads to screens that exist", () => {
    const ids = new Set(Object.keys(SAMPLE_TAPE.screens));
    expect(ids.has(SAMPLE_TAPE.start)).toBe(true);
    for (const [id, screen] of Object.entries(SAMPLE_TAPE.screens)) {
      for (const edge of Object.values(screen.on ?? {})) {
        const to = typeof edge === "string" ? edge : edge.to;
        expect(ids.has(to), `${id} -> ${to}`).toBe(true);
      }
    }
  });

  it("fills in values safely", () => {
    expect(fill('Text("{{verdict}}") @Money({{total}}) {{nope}}', vars)).toBe('Text("He said \\"hi\\"") @Money(120) 0');
  });
});

describe("the replay", () => {
  it("plays the whole watch script with no key, every reply a real screen or form question", async () => {
    const e = sample();
    const seen: string[] = [];
    for (const text of SAMPLE_TAPE.script) {
      const out = await e.handle(web(text));
      expect(["screen", "form"]).toContain(out.source);
      expect(out.note).toBeUndefined();
      if (out.lang) expect(out.valid, text).toBe(true);
      seen.push(out.messages.join("\n"));
    }
    const all = seen.join("\n---\n");
    expect(all).toContain("Each pays: $54.99");
    expect(all).toContain("ROUNDED UP\n--- Each pays $55.00 ---\nYou collect: $220.00\nTip becomes: $33.60");
    expect(all).toContain("Step: ########## 3/3");
    expect(seen.at(-1)).toContain("Score: ########## 3/3");
  });

  it("does the bill sums on whatever numbers are typed", async () => {
    const e = sample();
    for (const t of ["hi", "1", "90", "3", "0"]) await e.handle(web(t));
    const out = await e.handle(web("1"));
    expect(out.messages[0]).toContain("Each pays $30.00");
    expect(out.messages[0]).toContain("Tip becomes: $0.00");
  });

  it("keeps score in the quiz, right or wrong", async () => {
    const e = sample();
    for (const t of ["hi", "3", "1", "2"]) await e.handle(web(t));
    const out = await e.handle(web("2"));
    expect(out.messages[0]).toContain("Not quite: the Nokia 1100");
    expect(out.messages[0]).toContain("Score: ###------- 1/3");
  });

  it("follows free text that matches a path, and stays put with a note when nothing does", async () => {
    const e = sample();
    await e.handle(web("hi"));
    const cook = await e.handle(web("I'm hungry"));
    expect(cook.messages[0]).toMatch(/^COOK WITH WHAT I HAVE/);
    const lost = await e.handle(web("tell me a joke"));
    expect(lost.note).toBe(OFF_PATH_NOTE);
    expect(lost.messages[0]).toMatch(/^COOK WITH WHAT I HAVE/);
  });

  it("keeps each sender on their own path", async () => {
    const e = sample();
    await e.handle(web("hi", "web:sample:a"));
    await e.handle(web("hi", "web:sample:b"));
    await e.handle(web("3", "web:sample:a"));
    const b = await e.handle(web("2", "web:sample:b"));
    expect(b.messages[0]).toMatch(/^COOK/);
  });

  it("goes home from Main menu", async () => {
    const e = new Engine({ brain: new ReplayBrain(), limiter: new RateLimiter([{ ms: 60_000, max: 1000 }]) });
    for (const t of ["hi", "2"]) await e.handle(web(t));
    const home = await e.handle(web("4"));
    expect(home.messages[0]).toMatch(/^LAZY AI/);
  });
});

describe("a recorded sample", () => {
  it("replays what each screen looked up", async () => {
    const tape = {
      name: "t",
      start: "s1",
      script: ["hi"],
      screens: { s1: { lang: `root = Sms([t])\nt = Title("Rain")`, lookups: ["Weather in Pune"] } },
    };
    const e = new Engine({ brain: new ReplayBrain(tape), limiter: new RateLimiter([{ ms: 60_000, max: 1000 }]) });
    expect((await e.handle(web("hi"))).lookups).toEqual(["Weather in Pune"]);
  });

  it("is what the server plays when there is one, and the built-in sample otherwise", async () => {
    const { loadTape } = await import("../src/tape-file");
    const { existsSync } = await import("node:fs");
    expect(loadTape(undefined, "no/such/tape.json")).toBe(SAMPLE_TAPE);
    if (existsSync("tapes/sample.json")) expect(loadTape().name).toMatch(/^Recorded /);
  });

  it("plays its whole script on the app, every reply a real screen on its path", async () => {
    const { loadTape } = await import("../src/tape-file");
    const { existsSync } = await import("node:fs");
    if (!existsSync("tapes/sample.json")) return;
    const tape = loadTape();
    const e = new Engine({ brain: new ReplayBrain(tape), limiter: new RateLimiter([{ ms: 60_000, max: 1000 }]) });
    for (const text of tape.script) {
      const out = await e.handle(web(text, "web:sample:recorded"));
      expect(["screen", "form"], text).toContain(out.source);
      expect(out.note, text).toBeUndefined();
      if (out.lang) expect(out.valid, text).toBe(true);
    }
  });
});
