import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app";
import { Engine } from "../src/engine";
import { RateLimiter } from "../src/limits";
import { ReplayBrain } from "../src/replay";
import { twiml, twilioSignature, type TwilioOptions } from "../src/channels/twilio";
import { keyboard, telegramMessages } from "../src/channels/telegram";
import { FakeBrain, FORM, HOME } from "./helpers";

const open = () => new RateLimiter([{ ms: 60_000, max: 1000 }]);
const sampleEngine = () => new Engine({ brain: new ReplayBrain(), limiter: open() });

/** A stand-in for fetch that records each call and answers ok. */
function recorder() {
  const calls: { url: string; init: RequestInit }[] = [];
  const fn = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  }) as unknown as typeof fetch;
  return { fn, calls };
}

const form = (fields: Record<string, string>) => new URLSearchParams(fields).toString();
const FORM_HEADERS = { "content-type": "application/x-www-form-urlencoded" };

describe("Twilio", () => {
  const base: TwilioOptions = { validate: false, replyWithinMs: 5000 };

  it("answers an SMS webhook with TwiML, one Message per text, escaped", async () => {
    const app = await buildApp({ phones: sampleEngine(), sample: sampleEngine(), twilio: base, page: false });
    const res = await app.inject({ method: "POST", url: "/twilio/sms", headers: FORM_HEADERS, payload: form({ From: "+15551230000", To: "+15550001111", Body: "hi" }) });
    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toMatch(/text\/xml/);
    expect(res.body).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?><Response><Message>LAZY AI\n/);
    expect(res.body).toContain("1) Split a bill");
    expect(twiml(["a & <b>", "two"])).toBe('<?xml version="1.0" encoding="UTF-8"?><Response><Message>a &amp; &lt;b&gt;</Message><Message>two</Message></Response>');
    expect(twiml([])).toBe('<?xml version="1.0" encoding="UTF-8"?><Response></Response>');
  });

  it("styles a WhatsApp sender for WhatsApp", async () => {
    const app = await buildApp({ phones: sampleEngine(), sample: sampleEngine(), twilio: base, page: false });
    const res = await app.inject({ method: "POST", url: "/twilio/whatsapp", headers: FORM_HEADERS, payload: form({ From: "whatsapp:+919800000000", To: "whatsapp:+14155238886", Body: "hi" }) });
    expect(res.body).toContain("<Message>*Lazy AI*\n");
  });

  it("checks Twilio's signature against the public address", async () => {
    const token = "test-token";
    const opts: TwilioOptions = { ...base, authToken: token, validate: true, publicUrl: "https://brick.example.com" };
    const app = await buildApp({ phones: sampleEngine(), sample: sampleEngine(), twilio: opts, page: false });
    const params = { From: "+15551230000", To: "+15550001111", Body: "hi" };
    const good = twilioSignature(token, "https://brick.example.com/twilio/sms", params);
    const ok = await app.inject({ method: "POST", url: "/twilio/sms", headers: { ...FORM_HEADERS, "x-twilio-signature": good }, payload: form(params) });
    expect(ok.statusCode).toBe(200);
    const bad = await app.inject({ method: "POST", url: "/twilio/sms", headers: { ...FORM_HEADERS, "x-twilio-signature": "nope" }, payload: form(params) });
    expect(bad.statusCode).toBe(403);
    const none = await app.inject({ method: "POST", url: "/twilio/sms", headers: FORM_HEADERS, payload: form(params) });
    expect(none.statusCode).toBe(403);
  });

  it("signs the way Twilio does", () => {
    // Twilio's documented example; the same value comes out of Twilio's own helper library.
    const sig = twilioSignature("12345", "https://mycompany.com/myapp.php?foo=1&bar=2", {
      CallSid: "CA1234567890ABCDE",
      Caller: "+12349013030",
      Digits: "1234",
      From: "+12349013030",
      To: "+18005551212",
    });
    expect(sig).toBe("0/KCTR6DLpKmkAf8muzZqo1nDgQ=");
    expect(twilioSignature("tok", "https://brick.example.com/twilio/sms", { From: "+15551230000", To: "+15550001111", Body: "hi" })).toBe(
      "EZaoLeeT/kdbNqEHe13RUxS02EU=",
    );
  });

  it("answers empty and sends the texts through the API when the model is slow", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const fake = new FakeBrain([HOME]);
    const slow = { name: "slow", live: true, write: async (req: Parameters<FakeBrain["write"]>[0]) => (await gate, fake.write(req)) };
    const engine = new Engine({ brain: slow, limiter: open() });
    const rec = recorder();
    const opts: TwilioOptions = { ...base, accountSid: "AC123", authToken: "tok", replyWithinMs: 20, fetch: rec.fn };
    const app = await buildApp({ phones: engine, sample: sampleEngine(), twilio: opts, page: false });
    const res = await app.inject({ method: "POST", url: "/twilio/sms", headers: FORM_HEADERS, payload: form({ From: "+15551230000", To: "+15550001111", Body: "hi" }) });
    expect(res.body).toBe('<?xml version="1.0" encoding="UTF-8"?><Response></Response>');
    release();
    await new Promise((r) => setTimeout(r, 30));
    expect(rec.calls.length).toBe(1);
    expect(rec.calls[0]!.url).toBe("https://api.twilio.com/2010-04-01/Accounts/AC123/Messages.json");
    const sent = new URLSearchParams(String(rec.calls[0]!.init.body));
    expect(sent.get("From")).toBe("+15550001111");
    expect(sent.get("To")).toBe("+15551230000");
    expect(sent.get("Body")).toMatch(/^BRICK/);
    expect((rec.calls[0]!.init.headers as Record<string, string>).Authorization).toBe(`Basic ${Buffer.from("AC123:tok").toString("base64")}`);
  });

  it("refuses a webhook with no sender", async () => {
    const app = await buildApp({ phones: sampleEngine(), sample: sampleEngine(), twilio: base, page: false });
    const res = await app.inject({ method: "POST", url: "/twilio", headers: FORM_HEADERS, payload: form({ Body: "hi" }) });
    expect(res.statusCode).toBe(400);
  });
});

describe("Telegram", () => {
  async function setup(secret?: string) {
    const rec = recorder();
    const jobs: Promise<void>[] = [];
    const app = await buildApp({
      phones: sampleEngine(),
      sample: sampleEngine(),
      telegram: { token: "123:ABC", secret, fetch: rec.fn, track: (w) => jobs.push(w) },
      page: false,
    });
    const post = (text: string, headers: Record<string, string> = {}) =>
      app.inject({ method: "POST", url: "/telegram/webhook", headers, payload: { update_id: 1, message: { message_id: 1, chat: { id: 4242 }, text } } });
    return { rec, jobs, post };
  }

  it("answers at once, then sends the screen with reply buttons", async () => {
    const { rec, jobs, post } = await setup("s3cret");
    const res = await post("/start", { "x-telegram-bot-api-secret-token": "s3cret" });
    expect(res.statusCode).toBe(200);
    await Promise.all(jobs);
    const sends = rec.calls.filter((c) => c.url.endsWith("/sendMessage"));
    expect(rec.calls[0]!.url).toBe("https://api.telegram.org/bot123:ABC/sendChatAction");
    expect(sends.length).toBe(1);
    const body = JSON.parse(String(sends[0]!.init.body));
    expect(body.chat_id).toBe(4242);
    expect(body.parse_mode).toBe("HTML");
    expect(body.text).toMatch(/^<b>Lazy AI<\/b>/);
    expect(body.reply_markup.keyboard).toEqual([[{ text: "1 Split a bill" }], [{ text: "2 Cook with what I have" }], [{ text: "3 Pub quiz, 3 questions" }]]);
  });

  it("refuses a post without the secret", async () => {
    const { rec, post } = await setup("s3cret");
    expect((await post("hi")).statusCode).toBe(403);
    expect((await post("hi", { "x-telegram-bot-api-secret-token": "wrong" })).statusCode).toBe(403);
    expect(rec.calls.length).toBe(0);
  });

  it("lays out buttons: one choice a row, YES and NO side by side, or none", () => {
    expect(keyboard(["1 Tea", "YES", "NO"])).toMatchObject({ keyboard: [[{ text: "1 Tea" }], [{ text: "YES" }, { text: "NO" }]] });
    expect(keyboard([])).toEqual({ remove_keyboard: true });
    const msgs = telegramMessages(1, ["a", "b"], ["1 Tea"]);
    expect(msgs[0]!.reply_markup).toBeUndefined();
    expect(msgs[1]!.reply_markup).toBeDefined();
  });
});

describe("the web phone", () => {
  it("plays the sample with no key and reports segments", async () => {
    const app = await buildApp({ phones: sampleEngine(), sample: sampleEngine(), page: false });
    const res = await app.inject({ method: "POST", url: "/api/phone", payload: { id: "browser-tab-1", text: "hi", mode: "sample" } });
    expect(res.statusCode).toBe(200);
    const out = res.json();
    expect(out.source).toBe("screen");
    expect(out.lang).toMatch(/^root = Sms\(/);
    expect(out.segments).toEqual([{ encoding: "GSM-7", units: out.messages[0].length, segments: 1 }]);
  });

  it("refuses live mode when the server has no key, and bad requests", async () => {
    const app = await buildApp({ phones: sampleEngine(), sample: sampleEngine(), page: false });
    expect((await app.inject({ method: "POST", url: "/api/phone", payload: { id: "browser-tab-1", text: "hi", mode: "live" } })).statusCode).toBe(409);
    expect((await app.inject({ method: "POST", url: "/api/phone", payload: { id: "x", text: "hi" } })).statusCode).toBe(400);
    expect((await app.inject({ method: "POST", url: "/api/phone", payload: { id: "browser-tab-1" } })).statusCode).toBe(400);
  });

  it("uses the live engine when there is one", async () => {
    const live = new Engine({ brain: new FakeBrain([HOME]), limiter: open() });
    const app = await buildApp({ phones: live, sample: sampleEngine(), live, page: false });
    const info = (await app.inject({ method: "GET", url: "/api/info" })).json();
    expect(info.live).toBe(true);
    expect(info.script.length).toBeGreaterThan(5);
    const res = await app.inject({ method: "POST", url: "/api/phone", payload: { id: "browser-tab-1", text: "hi", mode: "live" } });
    expect(res.json().buttons).toEqual(["1 Split a bill", "2 Quiz", "3 Home"]);
    expect(res.json().screen).toEqual([{ kind: "title", text: "Brick" }]);
    expect(res.json().choices.map((c: { label: string }) => c.label)).toEqual(["Split a bill", "Quiz", "Home"]);
  });

  it("takes a photo or a try-again, and refuses anything that is not a photo", async () => {
    const photos = { read: async () => "A bill for Rs 500" };
    const live = new Engine({ brain: new FakeBrain([HOME, HOME, HOME]), limiter: open(), photos });
    const app = await buildApp({ phones: live, sample: sampleEngine(), live, page: false });
    const post = (payload: Record<string, unknown>) => app.inject({ method: "POST", url: "/api/phone", payload: { id: "browser-tab-1", mode: "live", ...payload } });
    expect((await app.inject({ method: "GET", url: "/api/info" })).json().photos).toBe(true);
    const big = "data:image/jpeg;base64," + "A".repeat(1_200_000);
    expect((await post({ text: "", image: big })).statusCode).toBe(200);
    expect((await post({ text: "", retry: true })).json().source).toBe("screen");
    expect((await post({ text: "", image: "data:text/html;base64,AAAA" })).statusCode).toBe(400);
    expect((await post({ text: "", image: "data:image/png;base64," + "A".repeat(4_000_000) })).statusCode).toBe(413);
  });

  it("serves the phone page", async () => {
    const app = await buildApp({ phones: sampleEngine(), sample: sampleEngine() });
    const res = await app.inject({ method: "GET", url: "/" });
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain("AI for people too lazy to prompt.");
    expect(res.body).toContain('src="/app/"');
    expect(res.body).toContain("What the AI wrote");
    expect(res.body).toContain('class="open-app" href="/app/"');
    const health = (await app.inject({ method: "GET", url: "/health" })).json();
    expect(health).toMatchObject({ ok: true, brain: "replay" });
  });

  it("does not count form steps toward the live limit", async () => {
    const live = new Engine({ brain: new FakeBrain(Array(60).fill(FORM)), limiter: open() });
    const app = await buildApp({ phones: live, sample: sampleEngine(), live, page: false });
    const post = (text: string) => app.inject({ method: "POST", url: "/api/phone", payload: { id: "browser-tab-1", text, mode: "live" } });
    const codes: number[] = [];
    codes.push((await post("split a bill")).statusCode);
    for (let i = 0; i < 10; i++) {
      codes.push((await post("80")).statusCode); // a form step: no model
      codes.push((await post("4")).statusCode); // the last answer: the model writes the next screen
    }
    for (let i = 0; i < 20; i++) codes.push((await post("menu")).statusCode);
    expect(codes.length).toBe(41);
    expect(codes.every((c) => c === 200)).toBe(true);
  });

  it("behind a proxy, trusts only the last hop, so a forged address does not count", async () => {
    const app = await buildApp({ phones: sampleEngine(), sample: sampleEngine(), page: false, trustProxy: true });
    app.get("/ip", async (req) => ({ ip: req.ip }));
    const res = await app.inject({ method: "GET", url: "/ip", headers: { "x-forwarded-for": "1.1.1.1, 2.2.2.2" } });
    expect(res.json().ip).toBe("2.2.2.2");
  });

  it("passes the app's chosen language to the engine", async () => {
    const live = new Engine({ brain: new FakeBrain([HOME]), limiter: open() });
    const seen: unknown[] = [];
    const handle = live.handle.bind(live);
    live.handle = async (m) => (seen.push(m), handle(m));
    const app = await buildApp({ phones: live, sample: sampleEngine(), live, page: false });
    await app.inject({ method: "POST", url: "/api/phone", payload: { id: "browser-tab-1", text: "hi", mode: "live", locale: "kn" } });
    expect(seen[0]).toMatchObject({ locale: "kn" });
  });

  it("passes the phone's time zone to the engine, and drops one that is not real", async () => {
    const live = new Engine({ brain: new FakeBrain([HOME, HOME]), limiter: open() });
    const seen: unknown[] = [];
    const handle = live.handle.bind(live);
    live.handle = async (m) => (seen.push(m), handle(m));
    const app = await buildApp({ phones: live, sample: sampleEngine(), live, page: false });
    await app.inject({ method: "POST", url: "/api/phone", payload: { id: "browser-tab-2", text: "hi", mode: "live", tz: "America/New_York" } });
    await app.inject({ method: "POST", url: "/api/phone", payload: { id: "browser-tab-3", text: "hi", mode: "live", tz: "Mars/Olympus" } });
    expect(seen[0]).toMatchObject({ timeZone: "America/New_York" });
    expect((seen[1] as { timeZone?: string }).timeZone).toBeUndefined();
  });
});

describe("Telegram's language", () => {
  it("language_code reaches the engine", async () => {
    const engine = sampleEngine();
    const seen: unknown[] = [];
    const handle = engine.handle.bind(engine);
    engine.handle = async (m) => (seen.push(m), handle(m));
    const rec = recorder();
    const jobs: Promise<void>[] = [];
    const app = await buildApp({ phones: engine, sample: sampleEngine(), telegram: { token: "1:A", fetch: rec.fn, track: (w) => jobs.push(w) }, page: false });
    await app.inject({ method: "POST", url: "/telegram/webhook", payload: { update_id: 1, message: { message_id: 1, chat: { id: 7 }, from: { id: 7, language_code: "hi" }, text: "hi" } } });
    await Promise.all(jobs);
    expect(seen[0]).toMatchObject({ locale: "hi" });
  });
});

describe("the installable app", () => {
  it("sends /app to /app/, where the installed app's service worker can reach it", async () => {
    const app = await buildApp({ phones: sampleEngine(), sample: sampleEngine() });
    const bare = await app.inject({ method: "GET", url: "/app" });
    expect(bare.statusCode).toBe(301);
    expect(bare.headers.location).toBe("/app/");
    const res = await app.inject({ method: "GET", url: "/app/" });
    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toMatch(/text\/html/);
    expect(res.body).toContain("Lazy AI");
  });

  it("offers a manifest a phone can install from", async () => {
    const app = await buildApp({ phones: sampleEngine(), sample: sampleEngine() });
    const res = await app.inject({ method: "GET", url: "/app/manifest.webmanifest" });
    expect(res.statusCode).toBe(200);
    const manifest = JSON.parse(res.body);
    expect(manifest).toMatchObject({ name: "Lazy AI", start_url: "/app/", display: "standalone" });
    expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === "maskable")).toBe(true);
  });

  it("lets the service worker control the app and never caches it stale", async () => {
    const app = await buildApp({ phones: sampleEngine(), sample: sampleEngine() });
    const res = await app.inject({ method: "GET", url: "/app/sw.js" });
    expect(res.statusCode).toBe(200);
    expect(res.headers["service-worker-allowed"]).toBe("/app/");
    expect(res.headers["cache-control"]).toBe("no-cache");
  });
});
