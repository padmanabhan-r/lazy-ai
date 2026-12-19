import { describe, expect, it } from "vitest";
import { Engine } from "../src/engine";
import { DailyBudget, RateLimiter } from "../src/limits";
import { SessionStore } from "../src/session";
import { CONFIRM, FakeBrain, FORM, HOME } from "./helpers";

const open = () => new RateLimiter([{ ms: 60_000, max: 1000 }]);

function engine(answers: ConstructorParameters<typeof FakeBrain>[0], extra: Partial<ConstructorParameters<typeof Engine>[0]> = {}) {
  const brain = new FakeBrain(answers);
  const logs: string[] = [];
  const e = new Engine({ brain, limiter: open(), log: (l) => logs.push(l), ...extra });
  return { e, brain, logs };
}

const sms = (text: string, from = "+15551230000") => ({ channel: "sms" as const, from, text });

describe("Engine", () => {
  it("answers a first text with the model's screen, and tells the model it is a new conversation", async () => {
    const { e, brain } = engine([HOME]);
    const out = await e.handle(sms("hi"));
    expect(out.source).toBe("screen");
    expect(out.messages[0]).toMatch(/^BRICK\n1\) Split a bill/);
    expect(out.buttons).toEqual(["1 Split a bill", "2 Quiz", "3 Home"]);
    expect(brain.asked[0]!.prompt).toBe('A new conversation (via a plain text message (SMS)). Their first text: "hi"');
    expect(brain.asked[0]!.system).toContain("Sms(children: any[])");
    expect(out.lang).toBe(HOME);
  });

  it("turns a reply of 1 into a pick the model can read, with the history so far", async () => {
    const { e, brain } = engine([HOME, CONFIRM]);
    await e.handle(sms("hi"));
    await e.handle(sms("one"));
    const req = brain.asked[1]!;
    expect(req.prompt).toBe('They replied 1, picking "Split a bill".');
    expect(req.history.map((h) => h.role)).toEqual(["user", "assistant"]);
    expect(req.history[1]!.content).toBe(HOME);
  });

  it("answers a number that is not on the screen without the model", async () => {
    const { e, brain } = engine([HOME]);
    await e.handle(sms("hi"));
    const out = await e.handle(sms("9"));
    expect(out.source).toBe("local");
    expect(out.messages).toEqual(["There's no 9 on this one. Reply 1, 2 or 3."]);
    expect(brain.asked.length).toBe(1);
  });

  it("asks a form one question per text without the model, then sends every answer at once", async () => {
    const { e, brain } = engine([FORM, HOME]);
    const first = await e.handle(sms("split a bill"));
    expect(first.messages).toEqual(["SPLIT THE BILL\n(1/2) How much?\nAn amount, like 24.50"]);
    const bad = await e.handle(sms("lots"));
    expect(bad.source).toBe("form");
    expect(bad.messages[0]).toMatch(/^I need an amount/);
    const second = await e.handle(sms("$80"));
    expect(second.messages[0]).toMatch(/^\(2\/2\) How many\?/);
    expect(brain.asked.length).toBe(1);
    await e.handle(sms("four"));
    expect(brain.asked.length).toBe(2);
    expect(brain.asked[1]!.turn).toEqual({ kind: "form", title: undefined, values: { total: 80, people: 4 } });
    expect(brain.asked[1]!.prompt).toBe("They filled in the form:\ntotal = 80\npeople = 4");
  });

  it("reads yes and no against a Confirm", async () => {
    const { e, brain } = engine([CONFIRM, HOME]);
    await e.handle(sms("book a table"));
    await e.handle(sms("yep"));
    expect(brain.asked[1]!.prompt).toBe('They replied YES to "Book it?".');
  });

  it("starts over on MENU, and on a choice that says so, forgetting the conversation", async () => {
    const { e, brain } = engine([HOME, HOME, HOME]);
    await e.handle(sms("hi"));
    await e.handle(sms("menu"));
    expect(brain.asked[1]!.turn.kind).toBe("start");
    expect(brain.asked[1]!.history).toEqual([]);
    await e.handle(sms("3"));
    expect(brain.asked[2]!.turn.kind).toBe("start");
    expect(brain.asked[2]!.history).toEqual([]);
  });

  it("keeps the person's language when they start over, so the home screen is in it too", async () => {
    const { e, brain } = engine([HOME, HOME, HOME]);
    const web = (text: string) => ({ channel: "web" as const, from: "web:live:tab", text, locale: "hi" });
    await e.handle(web("menu"));
    await e.handle({ channel: "web" as const, from: "web:live:tab", text: "menu" });
    await e.handle({ channel: "web" as const, from: "web:live:tab", text: "3" });
    for (const req of brain.asked) expect(req.prompt).toContain("Write everything in Hindi");
  });

  it("keeps the person's time zone for the model, even after they start over", async () => {
    const { e, brain } = engine([HOME, HOME]);
    await e.handle({ channel: "web" as const, from: "web:live:tz", text: "menu", timeZone: "Europe/London" });
    await e.handle({ channel: "web" as const, from: "web:live:tz", text: "menu" });
    for (const req of brain.asked) {
      expect(req.timeZone).toBe("Europe/London");
      expect(req.prompt).toContain("London time zone");
    }
  });

  it("drops a form hint written in another script when the person reads English", async () => {
    const form = `root = Sms([t, f])
t = Title("A complaint")
f = Form([Field("what", "What went wrong?", "text", null, false, "जैसे: parcel damaged"), Field("when", "Since when?", "text")])`;
    const { e } = engine([form]);
    const out = await e.handle({ channel: "web" as const, from: "web:live:tab", text: "complaint", locale: "en" });
    expect(out.ask?.question).toBe("What went wrong?");
    expect(out.ask?.hint).toBeUndefined();
  });

  it("keeps a form hint in the person's own script", async () => {
    const form = `root = Sms([t, f])
t = Title("शिकायत")
f = Form([Field("what", "क्या हुआ?", "text", null, false, "जैसे: बिजली गई"), Field("when", "कब से?", "text")])`;
    const { e } = engine([form]);
    const out = await e.handle({ channel: "web" as const, from: "web:live:tab", text: "शिकायत", locale: "hi" });
    expect(out.ask?.hint).toBe("जैसे: बिजली गई");
  });

  it("passes free text through to the model", async () => {
    const { e, brain } = engine([HOME, HOME]);
    await e.handle(sms("hi"));
    await e.handle(sms("what can you do?"));
    expect(brain.asked[1]!.prompt).toBe('They texted: "what can you do?"');
  });

  it("asks once more when the model's answer cannot be drawn, then shows it", async () => {
    const { e, brain } = engine(["Sure! Here are some options.", HOME]);
    const out = await e.handle(sms("hi"));
    expect(out.source).toBe("screen");
    expect(brain.asked[1]!.prompt).toMatch(/could not be drawn/);
  });

  it("apologises when the model fails twice, and keeps the screen the phone had", async () => {
    const { e } = engine([HOME, "nope", "still nope"]);
    await e.handle(sms("hi"));
    const out = await e.handle(sms("free text"));
    expect(out.source).toBe("error");
    expect(out.messages[0]).toMatch(/^That didn't work/);
    const again = await e.handle(sms("7"));
    expect(again.messages[0]).toMatch(/There's no 7/);
  });

  it("says so when the model cannot be reached", async () => {
    const { e, logs } = engine([new Error("timeout")]);
    const out = await e.handle(sms("hi"));
    expect(out.source).toBe("error");
    expect(out.messages[0]).toMatch(/couldn't reach/);
    expect(logs.join("\n")).not.toContain("5551230000");
  });

  it("stops at the daily model budget", async () => {
    const { e } = engine([HOME, HOME], { budget: new DailyBudget(1) });
    await e.handle(sms("hi"));
    const out = await e.handle(sms("what else"));
    expect(out.source).toBe("limited");
    expect(out.messages[0]).toMatch(/used up today/);
  });

  it("limits each sender, says so once, and never logs a whole number", async () => {
    const { e, logs } = engine([HOME, HOME, HOME], { limiter: new RateLimiter([{ ms: 60_000, max: 2 }]) });
    await e.handle(sms("hi"));
    await e.handle(sms("free text"));
    const third = await e.handle(sms("more"));
    expect(third.source).toBe("limited");
    expect(third.messages[0]).toMatch(/That's a lot at once/);
    const fourth = await e.handle(sms("more"));
    expect(fourth.messages).toEqual([]);
    expect(logs.length).toBeGreaterThan(0);
    for (const l of logs) expect(l).not.toMatch(/5551230000|\+1555/);
    // Someone else still gets through.
    const other = await e.handle(sms("hi", "+15559990000"));
    expect(other.source).toBe("screen");
  });

  it("asks a second text to wait while the first is being answered", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const brain = new FakeBrain([HOME]);
    const slow = { ...brain, name: "slow", live: true, write: async (req: Parameters<FakeBrain["write"]>[0]) => (await gate, brain.write(req)) };
    const e = new Engine({ brain: slow, limiter: open() });
    const first = e.handle(sms("hi"));
    const second = await e.handle(sms("hello?"));
    expect(second.source).toBe("busy");
    release();
    expect((await first).source).toBe("screen");
  });

  it("cuts a long inbound text and answers an empty one without the model", async () => {
    const { e, brain } = engine([HOME]);
    expect((await e.handle(sms("   "))).messages[0]).toMatch(/text only/);
    await e.handle(sms("x".repeat(5000)));
    expect((brain.asked[0]!.turn as { text: string }).text.length).toBe(500);
  });

  it("forgets a conversation that has gone quiet", async () => {
    let t = 0;
    const { e, brain } = engine([HOME, HOME], { sessions: new SessionStore({ ttlMs: 1000, now: () => t }) });
    await e.handle(sms("hi"));
    t = 5000;
    await e.handle(sms("2"));
    expect(brain.asked[1]!.turn.kind).toBe("start");
  });

  it("shows WhatsApp and Telegram their own styles", async () => {
    const { e } = engine([HOME, HOME]);
    expect((await e.handle({ channel: "whatsapp", from: "whatsapp:+1", text: "hi" })).messages[0]).toMatch(/^\*Brick\*/);
    expect((await e.handle({ channel: "telegram", from: "telegram:1", text: "hi" })).messages[0]).toMatch(/^<b>Brick<\/b>/);
  });
  for (const word of ["STOP", "stop", "unsubscribe", "/stop"]) {
    it(`"${word}" silences the sender until they text START`, async () => {
      const { e, brain } = engine([HOME, HOME]);
      const out = await e.handle(sms(word));
      expect(out.source).toBe("local");
      expect(out.messages).toEqual(["You won't hear from Lazy AI again. Text START any time to come back."]);
      expect((await e.handle(sms("hi"))).messages).toEqual([]);
      expect(brain.asked.length).toBe(0);
      const back = await e.handle(sms("start"));
      expect(back.source).toBe("screen");
      expect(brain.asked[0]!.turn.kind).toBe("start");
    });
  }
});

describe("a chat AI's tools, without the chat", () => {
  const web = (text: string, extra: Record<string, unknown> = {}) => ({ channel: "web" as const, from: "web:1", text, ...extra });

  it("reads a photo first and gives the model what it says, with the person's words", async () => {
    const seen: string[] = [];
    const photos = { read: async (img: string) => { seen.push(img); return "BESCOM bill. Amount due: Rs 1,846. Due 28 Dec."; } };
    const { e, brain } = engine([HOME], { photos });
    const out = await e.handle(web("What do I pay?", { image: "data:image/jpeg;base64,AAAA" }));
    expect(seen).toEqual(["data:image/jpeg;base64,AAAA"]);
    expect(out.source).toBe("screen");
    expect(brain.asked[0]!.prompt).toContain('"What do I pay?"');
    expect(brain.asked[0]!.prompt).toContain("They showed a photo. It reads:\nBESCOM bill. Amount due: Rs 1,846. Due 28 Dec.");
  });

  it("takes a photo with no words, and drops a form that was halfway", async () => {
    const photos = { read: async () => "A plate of idli" };
    const { e, brain } = engine([FORM, HOME], { photos });
    await e.handle(web("hi"));
    const out = await e.handle(web("", { image: "data:image/png;base64,AAAA" }));
    expect(out.source).toBe("screen");
    expect(brain.asked[1]!.prompt).toContain("They showed a photo with no words. It reads:\nA plate of idli");
  });

  it("says plainly when it cannot read photos or the photo fails", async () => {
    const none = engine([]);
    expect((await none.e.handle(web("", { image: "data:image/png;base64,AAAA" }))).messages[0]).toBe("Lazy AI can't look at photos here. Tap a choice or type instead.");
    const broken = engine([], { photos: { read: async () => { throw new Error("down"); } } });
    const out = await broken.e.handle(web("", { image: "data:image/png;base64,AAAA" }));
    expect(out.source).toBe("error");
    expect(out.messages[0]).toBe("Lazy AI couldn't read that photo. Try again with more light, or type instead.");
  });

  it("passes on what the model looked up, so the screen can say where facts came from", async () => {
    const { e } = engine([{ text: HOME, lookups: ["Weather in Pune"] }]);
    const out = await e.handle(web("weather in Pune"));
    expect(out.lookups).toEqual(["Weather in Pune"]);
  });

  it("tries the last answer again from the same place, with the same history", async () => {
    const { e, brain } = engine([HOME, CONFIRM, HOME]);
    await e.handle(web("hi"));
    await e.handle(web("1"));
    const again = await e.handle(web("", { retry: true }));
    expect(again.source).toBe("screen");
    expect(brain.asked[2]!.prompt).toBe(brain.asked[1]!.prompt);
    expect(brain.asked[2]!.history).toEqual(brain.asked[1]!.history);
    expect(again.choices?.map((c) => c.label)).toEqual(["Split a bill", "Quiz", "Home"]);
  });

  it("has nothing to try again before the first answer", async () => {
    const { e } = engine([]);
    expect((await e.handle(web("", { retry: true }))).messages[0]).toBe("Nothing to try again yet. Tap a choice to start.");
  });
});
