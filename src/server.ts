/**
 * Starts Lazy AI. With NEBIUS_API_KEY set, texts are answered by the model; without it, by the sample
 * conversation, so the webhooks can be tested before any credit is spent.
 */
import { buildApp } from "./app";
import { num } from "./env";
import { DEFAULT_MODEL, NebiusBrain, PhotoReader, PHOTO_MODEL } from "./brain";
import { defaultTools } from "./tools";
import { Engine } from "./engine";
import { RateLimiter } from "./limits";
import { ReplayBrain } from "./replay";
import { loadTape } from "./tape-file";
import { twilioOptions } from "./channels/twilio";
import { reachFromEnv } from "./channels/web";

const env = process.env;
const log = (line: string) => console.log(`${new Date().toISOString().slice(11, 19)} ${line}`);

const sample = new Engine({
  brain: new ReplayBrain(loadTape(env.REPLAY_FILE)),
  // The sample costs nothing, so it may be tapped through quickly.
  limiter: new RateLimiter([{ ms: 60_000, max: 60 }]),
});

const live = env.NEBIUS_API_KEY
  ? new Engine({
      brain: new NebiusBrain({
        apiKey: env.NEBIUS_API_KEY,
        model: env.AI_MODEL || DEFAULT_MODEL,
        maxTokens: num(env.AI_MAX_TOKENS, 2500),
        tools: defaultTools({ tavilyKey: env.TAVILY_API_KEY || undefined }),
        log,
      }),
      photos: env.PHOTOS === "0" ? undefined : new PhotoReader({ apiKey: env.NEBIUS_API_KEY, model: env.PHOTO_MODEL || PHOTO_MODEL }),
      log,
    })
  : undefined;

const twilio = env.TWILIO_AUTH_TOKEN || env.TWILIO_ENABLED === "1" ? { ...twilioOptions(env), log } : undefined;
const telegram = env.TELEGRAM_BOT_TOKEN ? { token: env.TELEGRAM_BOT_TOKEN, secret: env.TELEGRAM_WEBHOOK_SECRET || undefined, log } : undefined;
if (telegram && !telegram.secret) log("warning: TELEGRAM_WEBHOOK_SECRET is not set, so anyone could post to /telegram/webhook");

const app = await buildApp({
  phones: live ?? sample,
  sample,
  live,
  twilio,
  telegram,
  reach: reachFromEnv(env),
  trustProxy: env.TRUST_PROXY === "1",
});

const port = num(env.PORT, 8790);
const host = env.HOST ?? "127.0.0.1";
await app.listen({ port, host });
log(`Lazy AI is listening on http://${host === "0.0.0.0" ? "localhost" : host}:${port}`);
log(`brain: ${live ? `Nebius, ${env.AI_MODEL || DEFAULT_MODEL}` : "the sample conversation (no NEBIUS_API_KEY)"}`);
if (live) log(`tools: ${(live.brain as NebiusBrain).toolNames.join(", ")}${env.TAVILY_API_KEY ? "" : " (no TAVILY_API_KEY, so no web search)"}; photos: ${live.readsPhotos ? env.PHOTO_MODEL || PHOTO_MODEL : "off"}`);
log(`channels: web${twilio ? ", Twilio SMS and WhatsApp at /twilio" : ""}${telegram ? ", Telegram at /telegram/webhook" : ""}`);
