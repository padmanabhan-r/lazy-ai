/**
 * The phone in the browser: the same engine over HTTP, so anyone can try Lazy AI in a browser. Each browser
 * tab is one sender. The sample needs no key; live mode uses the model when the server has one.
 */
import { realTimeZone } from "../tools";
import type { FastifyInstance } from "fastify";
import type { Engine } from "../engine";
import { RateLimiter } from "../limits";
import { segmentInfo } from "../sms";

export interface WebOptions {
  sample: Engine;
  live?: Engine;
  /** What the page shows about reaching Lazy AI from a real phone. */
  reach: Reach;
  /** Live answers per browser address an hour, on top of the per-sender limits. */
  livePerHour?: number;
}

export interface Reach {
  sms?: string;
  whatsapp?: { number: string; join: string };
  telegram?: string;
}

export function reachFromEnv(env: NodeJS.ProcessEnv = process.env): Reach {
  return {
    sms: env.PUBLIC_SMS_NUMBER || undefined,
    whatsapp: env.PUBLIC_WHATSAPP_NUMBER && env.PUBLIC_WHATSAPP_JOIN ? { number: env.PUBLIC_WHATSAPP_NUMBER, join: env.PUBLIC_WHATSAPP_JOIN } : undefined,
    telegram: env.PUBLIC_TELEGRAM_BOT?.replace(/^@/, "") || undefined,
  };
}

const ID = /^[A-Za-z0-9_-]{8,64}$/;
const PHOTO = /^data:image\/(jpeg|png|webp);base64,/;

export function registerWeb(app: FastifyInstance, opts: WebOptions): void {
  const perAddress = new RateLimiter([{ ms: 3_600_000, max: opts.livePerHour ?? 40 }]);

  app.get("/api/info", async () => ({
    live: !!opts.live,
    model: opts.live ? (opts.live.brain as { model?: string }).model : undefined,
    reach: opts.reach,
    photos: !!opts.live?.readsPhotos,
    tools: (opts.live?.brain as { toolNames?: string[] } | undefined)?.toolNames ?? [],
    script: (opts.sample.brain as { tape?: { script: string[] } }).tape?.script ?? [],
  }));

  // A photo arrives as a data URL, shrunk on the phone first; 3 MB leaves room for a large one.
  app.post("/api/phone", { bodyLimit: 3_000_000 }, async (req, reply) => {
    const body = (req.body ?? {}) as { id?: unknown; text?: unknown; mode?: unknown; locale?: unknown; tz?: unknown; image?: unknown; retry?: unknown };
    if (body.image !== undefined && (typeof body.image !== "string" || !PHOTO.test(body.image.slice(0, 40)))) {
      return reply.code(400).send({ error: "A photo must be a JPEG, PNG or WebP image." });
    }
    const image = typeof body.image === "string" ? body.image : undefined;
    const retry = body.retry === true;
    const locale = typeof body.locale === "string" && /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(body.locale) ? body.locale : undefined;
    const id = typeof body.id === "string" && ID.test(body.id) ? body.id : null;
    if (!id || typeof body.text !== "string") return reply.code(400).send({ error: "Send { id, text, mode }" });
    const wantLive = body.mode === "live";
    if (wantLive && !opts.live) return reply.code(409).send({ error: "This server has no model key. Try the sample." });
    // Only answers the model writes count toward the live limit; a form's next question costs nothing.
    if (wantLive && !perAddress.allows(req.ip)) {
      return reply.code(429).send({ error: "That's a lot of live texts from here. Try the sample, or come back in an hour." });
    }
    const engine = wantLive ? opts.live! : opts.sample;
    const timeZone = realTimeZone(body.tz);
    const out = await engine.handle({ channel: "web", from: `web:${wantLive ? "live" : "sample"}:${id}`, text: body.text, locale, timeZone, image, retry });
    if (wantLive && (out.source === "screen" || out.source === "error")) perAddress.hit(req.ip);
    return {
      ...out,
      segments: out.messages.map((m) => segmentInfo(m)),
    };
  });
}
